import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isRetryableWhatsAppMessage } from "@/lib/orders/processing";
import {
  conversations,
  messages,
  monitoredChats,
  orderEvents,
  orderItems,
  orderReturns,
  orders,
  products,
  user,
  whatsappSessions,
} from "@/lib/db/schema";
import type {
  Activity,
  DailyActivityPoint,
  DashboardAnalytics,
  DashboardPayload,
  DashboardStats,
  MonitoredChatInfo,
  Order,
  OrderItem,
  OrderReturn,
  OrderStatus,
  Product,
  ProductWithStats,
  ReturnReason,
  ReturnStatus,
  WhatsAppSessionInfo,
} from "@/lib/types";

function requireDb() {
  if (!db) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return db;
}

let productsSchemaReady: Promise<void> | null = null;

async function ensureProductsSchema() {
  if (productsSchemaReady) return productsSchemaReady;
  const database = requireDb();
  productsSchemaReady = (async () => {
    try {
      await database.execute(sql`
        CREATE TABLE IF NOT EXISTS "products" (
          "id" text PRIMARY KEY NOT NULL,
          "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action,
          "name" text NOT NULL,
          "sku" text,
          "category" text,
          "price" integer,
          "stock" integer,
          "variants" text[] DEFAULT ARRAY[]::text[] NOT NULL,
          "description" text,
          "is_active" boolean DEFAULT true NOT NULL,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `);
      await database.execute(sql`
        CREATE INDEX IF NOT EXISTS "products_user_active_idx" ON "products" USING btree ("user_id","is_active")
      `);
      await database.execute(sql`
        CREATE INDEX IF NOT EXISTS "products_user_created_idx" ON "products" USING btree ("user_id","created_at")
      `);
      await database.execute(sql`
        ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "product_id" text REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action
      `);
    } catch (error) {
      productsSchemaReady = null;
      throw error;
    }
  })();
  return productsSchemaReady;
}

let returnsSchemaReady: Promise<void> | null = null;

async function ensureReturnsSchema() {
  if (returnsSchemaReady) return returnsSchemaReady;
  const database = requireDb();
  await ensureProductsSchema();
  returnsSchemaReady = (async () => {
    try {
      await database.execute(sql`
        DO $$ BEGIN
          CREATE TYPE "public"."return_reason" AS ENUM('size_exchange', 'damaged_item', 'refused_cod', 'wrong_item', 'other');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `);
      await database.execute(sql`
        DO $$ BEGIN
          CREATE TYPE "public"."return_status" AS ENUM('requested', 'approved', 'received', 'resolved', 'rejected');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
      `);
      await database.execute(sql`
        CREATE TABLE IF NOT EXISTS "order_returns" (
          "id" text PRIMARY KEY NOT NULL,
          "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action,
          "order_id" text REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action,
          "product_id" text REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action,
          "customer_name" text NOT NULL,
          "customer_phone" text NOT NULL,
          "item_name" text NOT NULL,
          "quantity" integer DEFAULT 1 NOT NULL,
          "variant" text,
          "exchange_variant" text,
          "reason" "return_reason" DEFAULT 'size_exchange' NOT NULL,
          "status" "return_status" DEFAULT 'requested' NOT NULL,
          "restock_item" boolean DEFAULT true NOT NULL,
          "restocked_at" timestamp with time zone,
          "refund_amount" integer,
          "notes" text,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `);
      await database.execute(sql`
        CREATE INDEX IF NOT EXISTS "order_returns_user_status_idx" ON "order_returns" USING btree ("user_id","status","created_at")
      `);
      await database.execute(sql`
        CREATE INDEX IF NOT EXISTS "order_returns_order_idx" ON "order_returns" USING btree ("user_id","order_id")
      `);
    } catch (error) {
      returnsSchemaReady = null;
      throw error;
    }
  })();
  return returnsSchemaReady;
}

export async function getOrCreateQrWorkspace(): Promise<{ id: string; name: string }> {
  const database = requireDb();
  const existing = await database.select({ id: user.id, name: user.name }).from(user).orderBy(asc(user.createdAt)).limit(1);
  if (existing[0]) return existing[0];

  const created = await database
    .insert(user)
    .values({ id: randomUUID(), name: "WhatsApp workspace" })
    .returning({ id: user.id, name: user.name });
  if (!created[0]) throw new Error("Could not create the WhatsApp workspace.");
  return created[0];
}

function formatPaymentLabel(method: string | null): string | null {
  if (!method) return null;
  const map: Record<string, string> = {
    cod: "COD",
    bank_transfer: "Bank Transfer",
    easypaisa: "EasyPaisa",
    jazzcash: "JazzCash",
    card: "Card",
    unknown: "Not specified",
  };
  return map[method.toLowerCase()] ?? method;
}

function mapEventTypeToActivity(eventType: string): Activity["type"] {
  if (eventType === "confirmed") return "confirmed";
  if (eventType === "rejected") return "rejected";
  if (eventType === "needs_information" || eventType === "cancellation_requested") return "missing";
  if (eventType === "detected" || eventType === "created") return "detected";
  return "updated";
}

function eventTitle(eventType: string): string {
  switch (eventType) {
    case "detected":
      return "New order detected";
    case "created":
      return "Manual order added";
    case "confirmed":
      return "Order confirmed";
    case "rejected":
      return "Order rejected";
    case "needs_information":
      return "Information needed";
    case "cancellation_requested":
      return "Cancellation requested";
    default:
      return "Order updated";
  }
}

async function hydrateOrders(userId: string, rows: (typeof orders.$inferSelect)[]): Promise<Order[]> {
  if (rows.length === 0) return [];
  const database = requireDb();
  await ensureProductsSchema();

  const orderIds = rows.map((row) => row.id);
  const conversationIds = Array.from(new Set(rows.map((row) => row.conversationId)));

  const [itemRows, messageRows, eventRows] = await Promise.all([
    database.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
    database
      .select()
      .from(messages)
      .where(and(eq(messages.userId, userId), inArray(messages.conversationId, conversationIds)))
      .orderBy(asc(messages.timestamp)),
    database
      .select()
      .from(orderEvents)
      .where(and(eq(orderEvents.userId, userId), inArray(orderEvents.orderId, orderIds)))
      .orderBy(desc(orderEvents.createdAt)),
  ]);

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push({
      id: item.id,
      productId: item.productId,
      itemName: item.itemName,
      quantity: item.quantity,
      variant: item.variant,
      notes: item.notes,
    });
    itemsByOrder.set(item.orderId, list);
  }

  const messagesByConversation = new Map<string, Order["messages"]>();
  for (const msg of messageRows) {
    const list = messagesByConversation.get(msg.conversationId) ?? [];
    list.push({
      id: msg.id,
      content: msg.content,
      timestamp: msg.timestamp.toISOString(),
      direction: msg.direction,
      messageType: msg.messageType,
    });
    messagesByConversation.set(msg.conversationId, list);
  }

  const eventsByOrder = new Map<string, Order["events"]>();
  for (const ev of eventRows) {
    const list = eventsByOrder.get(ev.orderId) ?? [];
    list.push({
      id: ev.id,
      eventType: ev.eventType,
      description: ev.description,
      createdAt: ev.createdAt.toISOString(),
    });
    eventsByOrder.set(ev.orderId, list);
  }

  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversationId,
    customerName: row.customerName ?? "Unknown customer",
    customerPhone: row.customerPhone ?? "Not provided",
    summary: row.aiSummary,
    status: row.status,
    paymentMethod: formatPaymentLabel(row.paymentMethod),
    confidence: row.confidence,
    receivedAt: (row.lastMessageAt ?? row.createdAt).toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    rejectedAt: row.rejectedAt?.toISOString() ?? null,
    rejectionReason: row.rejectionReason ?? null,
    deliveryAddress: row.deliveryAddress,
    missingInformation: row.missingInformation ?? [],
    suggestedReply: row.suggestedReply,
    items: itemsByOrder.get(row.id) ?? [],
    messages: messagesByConversation.get(row.conversationId) ?? [],
    events: eventsByOrder.get(row.id) ?? [],
  }));
}

export async function getOrCreateWhatsAppSession(userId: string): Promise<typeof whatsappSessions.$inferSelect> {
  const database = requireDb();
  const existing = await database
    .select()
    .from(whatsappSessions)
    .where(eq(whatsappSessions.userId, userId))
    .limit(1);

  if (existing[0]) return existing[0];

  const inserted = await database
    .insert(whatsappSessions)
    .values({
      userId,
      connectionStatus: "disconnected",
      autoMonitorNewChats: true,
    })
    .onConflictDoNothing({ target: whatsappSessions.userId })
    .returning();

  if (inserted[0]) return inserted[0];

  const refetched = await database
    .select()
    .from(whatsappSessions)
    .where(eq(whatsappSessions.userId, userId))
    .limit(1);

  return refetched[0]!;
}

export async function getWhatsAppSummary(userId: string): Promise<WhatsAppSessionInfo> {
  const database = requireDb();
  const session = await getOrCreateWhatsAppSession(userId);
  const chatRows = await database
    .select({ isMonitored: monitoredChats.isMonitored })
    .from(monitoredChats)
    .where(and(eq(monitoredChats.userId, userId), eq(monitoredChats.whatsappSessionId, session.id)));

  const totalChatsCount = chatRows.length;
  const monitoredChatsCount = chatRows.filter((row) => row.isMonitored).length;

  return {
    id: session.id,
    connectionStatus: session.connectionStatus,
    phoneNumber: session.phoneNumber,
    displayName: session.displayName,
    qrCode: session.qrCode,
    pairingCode: session.pairingCode,
    lastError: session.lastError,
    autoMonitorNewChats: session.autoMonitorNewChats,
    lastConnectedAt: session.lastConnectedAt?.toISOString() ?? null,
    monitoredChatsCount,
    totalChatsCount,
  };
}

export async function getMonitoredChats(userId: string): Promise<MonitoredChatInfo[]> {
  const database = requireDb();
  const session = await getOrCreateWhatsAppSession(userId);
  const rows = await database
    .select()
    .from(monitoredChats)
    .where(and(eq(monitoredChats.userId, userId), eq(monitoredChats.whatsappSessionId, session.id)))
    .orderBy(desc(monitoredChats.lastMessageAt), desc(monitoredChats.createdAt));

  return rows.map((row) => ({
    id: row.id,
    chatId: row.chatId,
    contactName: row.contactName,
    phoneNumber: row.phoneNumber,
    lastMessage: row.lastMessage,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    isMonitored: row.isMonitored,
  }));
}

export type WhatsAppFailureMessage = {
  id: string;
  conversationId: string;
  chatId: string;
  customerName: string | null;
  messageType: string;
  content: string;
  timestamp: string;
  processingStatus: "failed" | "awaiting_processing";
  processingError: string | null;
  retryable: boolean;
};

export async function getWhatsAppFailureMessages(
  userId: string,
  limit = 50,
): Promise<{ messages: WhatsAppFailureMessage[]; hasMore: boolean }> {
  const database = requireDb();
  const rows = await database
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      chatId: conversations.chatId,
      customerName: conversations.customerName,
      messageType: messages.messageType,
      content: messages.content,
      timestamp: messages.timestamp,
      processingStatus: messages.processingStatus,
      processingError: messages.processingError,
    })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(
      and(
        eq(messages.userId, userId),
        eq(conversations.userId, userId),
        inArray(messages.processingStatus, ["failed", "awaiting_processing"]),
      ),
    )
    .orderBy(desc(messages.timestamp))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  return {
    messages: rows.slice(0, limit).map((row) => ({
      ...row,
      timestamp: row.timestamp.toISOString(),
      processingStatus: row.processingStatus as "failed" | "awaiting_processing",
      retryable: isRetryableWhatsAppMessage(row.messageType),
    })),
    hasMore,
  };
}

export async function getPendingOrderCount(userId: string): Promise<number> {
  const database = requireDb();
  const rows = await database
    .select({ total: count() })
    .from(orders)
    .where(and(eq(orders.userId, userId), inArray(orders.status, ["pending", "needs_information"])));
  return Number(rows[0]?.total ?? 0);
}

function buildSevenDayBuckets(orderDates: Date[]): DailyActivityPoint[] {
  const dayFormatter = new Intl.DateTimeFormat("en-PK", { weekday: "short", timeZone: "Asia/Karachi" });
  const keyFormatter = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Karachi",
  });

  const counts = new Map<string, number>();
  for (const d of orderDates) {
    const key = keyFormatter.format(d);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const points: DailyActivityPoint[] = [];
  const now = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(now.getTime() - offset * 86_400_000);
    const prevDay = new Date(now.getTime() - (offset + 7) * 86_400_000);
    const key = keyFormatter.format(day);
    const prevKey = keyFormatter.format(prevDay);
    points.push({
      date: key,
      label: dayFormatter.format(day),
      count: counts.get(key) ?? 0,
      previousCount: counts.get(prevKey) ?? 0,
    });
  }
  return points;
}

function buildDashboardAnalytics(
  periodOrderCount: number,
  itemRows: Array<{ itemName: string; quantity: number; orderId: string }>,
  paymentRows: Array<{ paymentMethod: string | null }>,
  confidenceRows: Array<{ confidence: number }>,
): DashboardAnalytics {
  const itemMap = new Map<string, { units: number; orderIds: Set<string> }>();
  for (const row of itemRows) {
    const itemName = row.itemName.trim() || "Unspecified item";
    const current = itemMap.get(itemName) ?? { units: 0, orderIds: new Set<string>() };
    current.units += row.quantity;
    current.orderIds.add(row.orderId);
    itemMap.set(itemName, current);
  }

  const topItems = Array.from(itemMap.entries())
    .map(([itemName, value]) => ({
      itemName,
      units: value.units,
      orderCount: value.orderIds.size,
    }))
    .sort((a, b) => b.units - a.units || b.orderCount - a.orderCount)
    .slice(0, 5);

  const paymentMap = new Map<string, number>();
  for (const row of paymentRows) {
    const method = formatPaymentLabel(row.paymentMethod) ?? "Not specified";
    paymentMap.set(method, (paymentMap.get(method) ?? 0) + 1);
  }
  const paymentTotal = paymentRows.length;
  const paymentMethods = Array.from(paymentMap.entries())
    .map(([method, count]) => ({
      method,
      count,
      share: paymentTotal > 0 ? count / paymentTotal : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const confidenceTotal = confidenceRows.length;
  const confidenceSum = confidenceRows.reduce((total, row) => total + row.confidence, 0);
  const confidence = confidenceRows.reduce(
    (result, row) => {
      if (row.confidence >= 0.8) result.high += 1;
      else if (row.confidence >= 0.6) result.medium += 1;
      else result.low += 1;
      return result;
    },
    { high: 0, medium: 0, low: 0 },
  );

  return {
    periodOrderCount,
    topItems,
    paymentMethods,
    confidence: {
      average: confidenceTotal > 0 ? confidenceSum / confidenceTotal : 0,
      ...confidence,
      lowCount: confidence.low,
    },
  };
}

export async function getDashboardData(userId: string): Promise<DashboardPayload> {
  const database = requireDb();
  await ensureProductsSchema();
  const fifteenDaysAgo = new Date(Date.now() - 15 * 86_400_000);

  const [
    statusCounts,
    recentOrderRows,
    twoWeekOrderDates,
    recentEventRows,
    itemRows,
    paymentRows,
    confidenceRows,
    whatsapp,
  ] = await Promise.all([
    database
      .select({ status: orders.status, total: count() })
      .from(orders)
      .where(eq(orders.userId, userId))
      .groupBy(orders.status),
    database
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.updatedAt), desc(orders.createdAt))
      .limit(8),
    database
      .select({ createdAt: orders.createdAt })
      .from(orders)
      .where(and(eq(orders.userId, userId), gte(orders.createdAt, fifteenDaysAgo))),
    database
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.userId, userId))
      .orderBy(desc(orderEvents.createdAt))
      .limit(10),
    database
      .select({ itemName: orderItems.itemName, quantity: orderItems.quantity, orderId: orderItems.orderId })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(eq(orders.userId, userId)),
    database.select({ paymentMethod: orders.paymentMethod }).from(orders).where(eq(orders.userId, userId)),
    database.select({ confidence: orders.confidence }).from(orders).where(eq(orders.userId, userId)),
    getWhatsAppSummary(userId),
  ]);

  const stats = statusCounts.reduce<DashboardStats>(
    (acc, row) => {
      const value = Number(row.total);
      acc.total += value;
      if (row.status === "pending") acc.pending = value;
      if (row.status === "needs_information") acc.needsInformation = value;
      if (row.status === "confirmed") acc.confirmed = value;
      if (row.status === "rejected") acc.rejected = value;
      return acc;
    },
    { total: 0, pending: 0, needsInformation: 0, confirmed: 0, rejected: 0 },
  );

  const hydratedOrders = await hydrateOrders(userId, recentOrderRows);

  const activities: Activity[] = recentEventRows.map((event) => ({
    id: event.id,
    orderId: event.orderId,
    type: mapEventTypeToActivity(event.eventType),
    title: eventTitle(event.eventType),
    description: event.description,
    timestamp: event.createdAt.toISOString(),
  }));

  const dailyActivity = buildSevenDayBuckets(twoWeekOrderDates.map((row) => row.createdAt));
  const periodOrderCount = dailyActivity.reduce((sum, point) => sum + point.count, 0);

  return {
    stats,
    dailyActivity,
    analytics: buildDashboardAnalytics(periodOrderCount, itemRows, paymentRows, confidenceRows),
    orders: hydratedOrders,
    activities,
    whatsapp,
  };
}

export async function getOrders(
  userId: string,
  options: { limit?: number } = {},
): Promise<Order[]> {
  const database = requireDb();
  const limit = Math.max(1, Math.min(options.limit ?? 250, 10_000));
  const rows = await database
    .select()
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.lastMessageAt), desc(orders.createdAt))
    .limit(limit);

  return hydrateOrders(userId, rows);
}

export async function getOrderById(userId: string, id: string): Promise<Order | null> {
  const database = requireDb();
  const rows = await database
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), eq(orders.id, id)))
    .limit(1);

  if (!rows[0]) return null;
  const hydrated = await hydrateOrders(userId, rows);
  return hydrated[0] ?? null;
}

export type OrderItemInput = {
  productId?: string | null;
  itemName: string;
  quantity: number;
  variant?: string | null;
  notes?: string | null;
};

export type CreateManualOrderInput = {
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string | null;
  paymentMethod?: string | null;
  summary?: string;
  status?: OrderStatus;
  items: OrderItemInput[];
};

export async function createManualOrder(userId: string, input: CreateManualOrderInput): Promise<Order> {
  const database = requireDb();
  await ensureProductsSchema();
  const now = new Date();
  const digits = input.customerPhone.replace(/\D/g, "") || crypto.randomUUID().slice(0, 10);
  const chatId = `manual:${digits}`;

  const existingConversations = await database
    .select()
    .from(conversations)
    .where(and(eq(conversations.userId, userId), eq(conversations.chatId, chatId)))
    .limit(1);

  let conversationId = existingConversations[0]?.id;
  if (!conversationId) {
    const [createdConv] = await database
      .insert(conversations)
      .values({
        userId,
        chatId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        lastMessageAt: now,
      })
      .returning();
    conversationId = createdConv.id;
  } else {
    await database
      .update(conversations)
      .set({
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        lastMessageAt: now,
        updatedAt: now,
      })
      .where(eq(conversations.id, conversationId));
  }

  const missingInfo: string[] = [];
  if (!input.deliveryAddress?.trim()) missingInfo.push("Delivery address");

  const status: OrderStatus =
    input.status ?? (missingInfo.length > 0 ? "needs_information" : "pending");

  const autoSummary =
    input.summary?.trim() ||
    input.items
      .map((item) => `${item.quantity}x ${item.itemName}${item.variant ? ` (${item.variant})` : ""}`)
      .join(", ");

  const [createdOrder] = await database
    .insert(orders)
    .values({
      userId,
      conversationId,
      status,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      deliveryAddress: input.deliveryAddress?.trim() || null,
      paymentMethod: input.paymentMethod?.trim() || null,
      confidence: 1,
      aiSummary: autoSummary || "Manual order entry",
      missingInformation: missingInfo,
      suggestedReply:
        missingInfo.length > 0
          ? "Please share your complete delivery address so we can process your order."
          : null,
      lastMessageAt: now,
      confirmedAt: status === "confirmed" ? now : null,
      rejectedAt: status === "rejected" ? now : null,
    })
    .returning();

  if (input.items.length > 0) {
    await database.insert(orderItems).values(
      input.items.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId ?? null,
        itemName: item.itemName.trim(),
        quantity: Math.max(1, Math.round(item.quantity)),
        variant: item.variant?.trim() || null,
        notes: item.notes?.trim() || null,
      })),
    );
  }

  await database.insert(orderEvents).values({
    userId,
    orderId: createdOrder.id,
    eventType: "created",
    newValue: { status, itemCount: input.items.length },
    description: `${input.customerName.trim()} · ${autoSummary}`,
  });

  const hydrated = await getOrderById(userId, createdOrder.id);
  return hydrated!;
}

export type UpdateOrderInput = {
  status?: OrderStatus;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string | null;
  paymentMethod?: string | null;
  summary?: string;
  rejectionReason?: string | null;
  missingInformation?: string[];
  items?: OrderItemInput[];
};

export async function updateOrder(
  userId: string,
  orderId: string,
  input: UpdateOrderInput,
): Promise<Order | null> {
  const database = requireDb();
  await ensureProductsSchema();
  const existing = await getOrderById(userId, orderId);
  if (!existing) return null;

  const now = new Date();
  const nextStatus = input.status ?? existing.status;
  const nextAddress =
    input.deliveryAddress !== undefined ? input.deliveryAddress?.trim() || null : existing.deliveryAddress;

  let nextMissing = input.missingInformation ?? existing.missingInformation;
  if (input.missingInformation === undefined && nextAddress) {
    nextMissing = nextMissing.filter((item) => !item.toLowerCase().includes("address"));
  }
  if (nextStatus === "confirmed") {
    nextMissing = [];
  }

  const updateValues: Partial<typeof orders.$inferInsert> = {
    updatedAt: now,
    status: nextStatus,
    missingInformation: nextMissing,
  };

  if (input.customerName !== undefined) updateValues.customerName = input.customerName.trim();
  if (input.customerPhone !== undefined) updateValues.customerPhone = input.customerPhone.trim();
  if (input.deliveryAddress !== undefined) updateValues.deliveryAddress = nextAddress;
  if (input.paymentMethod !== undefined) updateValues.paymentMethod = input.paymentMethod?.trim() || null;
  if (input.summary !== undefined) updateValues.aiSummary = input.summary.trim();
  if (input.rejectionReason !== undefined) {
    updateValues.rejectionReason = input.rejectionReason?.trim() || null;
  }

  if (nextStatus === "confirmed" && existing.status !== "confirmed") {
    updateValues.confirmedAt = now;
    updateValues.rejectedAt = null;
    updateValues.rejectionReason = null;
  } else if (nextStatus === "rejected" && existing.status !== "rejected") {
    updateValues.rejectedAt = now;
    updateValues.confirmedAt = null;
  } else if (nextStatus === "pending" || nextStatus === "needs_information") {
    if (existing.status === "confirmed") updateValues.confirmedAt = null;
    if (existing.status === "rejected") {
      updateValues.rejectedAt = null;
      updateValues.rejectionReason = null;
    }
  }

  await database
    .update(orders)
    .set(updateValues)
    .where(and(eq(orders.userId, userId), eq(orders.id, orderId)));

  if (input.items !== undefined) {
    await database.delete(orderItems).where(eq(orderItems.orderId, orderId));
    if (input.items.length > 0) {
      await database.insert(orderItems).values(
        input.items.map((item) => ({
          orderId,
          productId: item.productId ?? null,
          itemName: item.itemName.trim(),
          quantity: Math.max(1, Math.round(item.quantity)),
          variant: item.variant?.trim() || null,
          notes: item.notes?.trim() || null,
        })),
      );
    }
  }

  const eventType =
    nextStatus !== existing.status
      ? nextStatus === "confirmed"
        ? "confirmed"
        : nextStatus === "rejected"
          ? "rejected"
          : nextStatus === "needs_information"
            ? "needs_information"
            : "updated"
      : "updated";

  const customerLabel = input.customerName?.trim() || existing.customerName;
  const description =
    eventType === "confirmed"
      ? `${customerLabel} · order confirmed`
      : eventType === "rejected"
        ? `${customerLabel}${input.rejectionReason?.trim() ? ` · ${input.rejectionReason.trim()}` : " · order rejected"}`
        : eventType === "needs_information"
          ? `${customerLabel} · marked needs information`
          : `${customerLabel} · order details updated`;

  await database.insert(orderEvents).values({
    userId,
    orderId,
    eventType,
    previousValue: { status: existing.status, deliveryAddress: existing.deliveryAddress },
    newValue: { status: nextStatus, deliveryAddress: nextAddress },
    description,
  });

  return getOrderById(userId, orderId);
}

export async function bulkUpdateOrders(
  userId: string,
  orderIds: string[],
  status: OrderStatus,
  rejectionReason?: string,
): Promise<number> {
  if (orderIds.length === 0) return 0;
  const database = requireDb();

  const matching = await database
    .select({ id: orders.id, customerName: orders.customerName, status: orders.status })
    .from(orders)
    .where(and(eq(orders.userId, userId), inArray(orders.id, orderIds)));

  if (matching.length === 0) return 0;

  const now = new Date();
  const validIds = matching.map((row) => row.id);

  await database
    .update(orders)
    .set({
      status,
      updatedAt: now,
      ...(status === "confirmed"
        ? {
            confirmedAt: sql`COALESCE(${orders.confirmedAt}, ${now})`,
            rejectedAt: null,
            rejectionReason: null,
            missingInformation: [],
          }
        : status === "rejected"
          ? {
              confirmedAt: null,
              rejectedAt: sql`COALESCE(${orders.rejectedAt}, ${now})`,
              rejectionReason: rejectionReason?.trim() || null,
            }
          : {}),
    })
    .where(and(eq(orders.userId, userId), inArray(orders.id, validIds)));

  await database.insert(orderEvents).values(
    matching.map((row) => ({
      userId,
      orderId: row.id,
      eventType: status === "confirmed" ? "confirmed" : status === "rejected" ? "rejected" : "updated",
      previousValue: { status: row.status },
      newValue: { status },
      description: `${row.customerName ?? "Customer"} · bulk ${status.replace("_", " ")}`,
    })),
  );

  return validIds.length;
}

export async function deleteOrder(userId: string, orderId: string): Promise<boolean> {
  const database = requireDb();
  const deleted = await database
    .delete(orders)
    .where(and(eq(orders.userId, userId), eq(orders.id, orderId)))
    .returning({ id: orders.id });
  return deleted.length > 0;
}

export async function updateWhatsAppSettings(
  userId: string,
  settings: { autoMonitorNewChats: boolean },
): Promise<WhatsAppSessionInfo> {
  const database = requireDb();
  const session = await getOrCreateWhatsAppSession(userId);
  await database
    .update(whatsappSessions)
    .set({
      autoMonitorNewChats: settings.autoMonitorNewChats,
      updatedAt: new Date(),
    })
    .where(eq(whatsappSessions.id, session.id));

  return getWhatsAppSummary(userId);
}

export async function toggleMonitoredChat(
  userId: string,
  monitoredChatId: string,
  isMonitored: boolean,
): Promise<MonitoredChatInfo | null> {
  const database = requireDb();
  const updated = await database
    .update(monitoredChats)
    .set({ isMonitored, updatedAt: new Date() })
    .where(and(eq(monitoredChats.userId, userId), eq(monitoredChats.id, monitoredChatId)))
    .returning();

  const row = updated[0];
  if (!row) return null;
  return {
    id: row.id,
    chatId: row.chatId,
    contactName: row.contactName,
    phoneNumber: row.phoneNumber,
    lastMessage: row.lastMessage,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    isMonitored: row.isMonitored,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function getProducts(userId: string): Promise<Product[]> {
  const database = requireDb();
  await ensureProductsSchema();
  const rows = await database
    .select()
    .from(products)
    .where(eq(products.userId, userId))
    .orderBy(desc(products.createdAt));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    sku: row.sku ?? null,
    category: row.category ?? null,
    price: row.price ?? null,
    stock: row.stock ?? null,
    variants: row.variants ?? [],
    description: row.description ?? null,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getProductsWithStats(userId: string): Promise<ProductWithStats[]> {
  const database = requireDb();
  await ensureProductsSchema();
  const [productList, itemRows] = await Promise.all([
    getProducts(userId),
    database
      .select({
        orderId: orders.id,
        status: orders.status,
        productId: orderItems.productId,
        itemName: orderItems.itemName,
        quantity: orderItems.quantity,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(eq(orders.userId, userId)),
  ]);

  return productList.map((product) => {
    const normalizedName = product.name.trim().toLowerCase();
    let totalUnitsOrdered = 0;
    let confirmedUnits = 0;
    const matchedOrderIds = new Set<string>();

    for (const row of itemRows) {
      if (row.status === "rejected") continue;
      const matchesId = row.productId && row.productId === product.id;
      const matchesName = row.itemName.trim().toLowerCase() === normalizedName;
      if (matchesId || matchesName) {
        totalUnitsOrdered += row.quantity;
        if (row.status === "confirmed") {
          confirmedUnits += row.quantity;
        }
        matchedOrderIds.add(row.orderId);
      }
    }

    return {
      ...product,
      totalUnitsOrdered,
      confirmedUnits,
      orderCount: matchedOrderIds.size,
      revenue: totalUnitsOrdered * (product.price ?? 0),
    };
  });
}

export type CreateProductInput = {
  name: string;
  sku?: string | null;
  category?: string | null;
  price?: number | null;
  stock?: number | null;
  variants?: string[];
  description?: string | null;
  isActive?: boolean;
};

export async function createProduct(userId: string, input: CreateProductInput): Promise<Product> {
  const database = requireDb();
  await ensureProductsSchema();
  const [created] = await database
    .insert(products)
    .values({
      userId,
      name: input.name.trim(),
      sku: input.sku?.trim() || null,
      category: input.category?.trim() || null,
      price: input.price ?? null,
      stock: input.stock ?? null,
      variants: (input.variants ?? []).map((v) => v.trim()).filter(Boolean),
      description: input.description?.trim() || null,
      isActive: input.isActive ?? true,
    })
    .returning();

  return {
    id: created.id,
    name: created.name,
    sku: created.sku ?? null,
    category: created.category ?? null,
    price: created.price ?? null,
    stock: created.stock ?? null,
    variants: created.variants ?? [],
    description: created.description ?? null,
    isActive: created.isActive,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export type UpdateProductInput = Partial<CreateProductInput>;

export async function updateProduct(
  userId: string,
  productId: string,
  input: UpdateProductInput,
): Promise<Product | null> {
  const database = requireDb();
  await ensureProductsSchema();
  const values: Partial<typeof products.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.name !== undefined) values.name = input.name.trim();
  if (input.sku !== undefined) values.sku = input.sku?.trim() || null;
  if (input.category !== undefined) values.category = input.category?.trim() || null;
  if (input.price !== undefined) values.price = input.price ?? null;
  if (input.stock !== undefined) values.stock = input.stock ?? null;
  if (input.variants !== undefined) {
    values.variants = input.variants.map((v) => v.trim()).filter(Boolean);
  }
  if (input.description !== undefined) values.description = input.description?.trim() || null;
  if (input.isActive !== undefined) values.isActive = input.isActive;

  const [updated] = await database
    .update(products)
    .set(values)
    .where(and(eq(products.userId, userId), eq(products.id, productId)))
    .returning();

  if (!updated) return null;
  return {
    id: updated.id,
    name: updated.name,
    sku: updated.sku ?? null,
    category: updated.category ?? null,
    price: updated.price ?? null,
    stock: updated.stock ?? null,
    variants: updated.variants ?? [],
    description: updated.description ?? null,
    isActive: updated.isActive,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteProduct(userId: string, productId: string): Promise<boolean> {
  const database = requireDb();
  await ensureProductsSchema();
  const deleted = await database
    .delete(products)
    .where(and(eq(products.userId, userId), eq(products.id, productId)))
    .returning({ id: products.id });

  return deleted.length > 0;
}

function serializeOrderReturn(row: typeof orderReturns.$inferSelect): OrderReturn {
  return {
    id: row.id,
    orderId: row.orderId ?? null,
    productId: row.productId ?? null,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    itemName: row.itemName,
    quantity: row.quantity,
    variant: row.variant ?? null,
    exchangeVariant: row.exchangeVariant ?? null,
    reason: row.reason,
    status: row.status,
    restockItem: row.restockItem,
    restockedAt: row.restockedAt ? row.restockedAt.toISOString() : null,
    refundAmount: row.refundAmount ?? null,
    notes: row.notes ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getReturns(userId: string): Promise<OrderReturn[]> {
  const database = requireDb();
  await ensureReturnsSchema();
  const rows = await database
    .select()
    .from(orderReturns)
    .where(eq(orderReturns.userId, userId))
    .orderBy(desc(orderReturns.createdAt));

  return rows.map(serializeOrderReturn);
}

export type CreateReturnInput = {
  orderId?: string | null;
  productId?: string | null;
  customerName: string;
  customerPhone: string;
  itemName: string;
  quantity: number;
  variant?: string | null;
  exchangeVariant?: string | null;
  reason: ReturnReason;
  status?: ReturnStatus;
  restockItem: boolean;
  refundAmount?: number | null;
  notes?: string | null;
};

export async function createReturn(userId: string, input: CreateReturnInput): Promise<OrderReturn> {
  const database = requireDb();
  await ensureReturnsSchema();
  const now = new Date();
  const status: ReturnStatus = input.status ?? "requested";
  const shouldRestockNow =
    (status === "received" || status === "resolved") &&
    input.restockItem &&
    Boolean(input.productId);

  const [created] = await database
    .insert(orderReturns)
    .values({
      userId,
      orderId: input.orderId?.trim() || null,
      productId: input.productId?.trim() || null,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      itemName: input.itemName.trim(),
      quantity: Math.max(1, Math.round(input.quantity)),
      variant: input.variant?.trim() || null,
      exchangeVariant: input.exchangeVariant?.trim() || null,
      reason: input.reason,
      status,
      restockItem: input.restockItem,
      restockedAt: shouldRestockNow ? now : null,
      refundAmount: input.refundAmount ?? null,
      notes: input.notes?.trim() || null,
    })
    .returning();

  if (shouldRestockNow && created.productId) {
    await database
      .update(products)
      .set({
        stock: sql`${products.stock} + ${created.quantity}`,
        updatedAt: now,
      })
      .where(
        and(
          eq(products.userId, userId),
          eq(products.id, created.productId),
          sql`${products.stock} IS NOT NULL`,
        ),
      );
  }

  return serializeOrderReturn(created);
}

export type UpdateReturnInput = {
  status?: ReturnStatus;
  reason?: ReturnReason;
  exchangeVariant?: string | null;
  restockItem?: boolean;
  refundAmount?: number | null;
  notes?: string | null;
  productId?: string | null;
};

export async function updateReturn(
  userId: string,
  returnId: string,
  input: UpdateReturnInput,
): Promise<OrderReturn | null> {
  const database = requireDb();
  await ensureReturnsSchema();
  const [existing] = await database
    .select()
    .from(orderReturns)
    .where(and(eq(orderReturns.userId, userId), eq(orderReturns.id, returnId)))
    .limit(1);

  if (!existing) return null;

  const now = new Date();
  const nextStatus = input.status ?? existing.status;
  const nextRestockItem = input.restockItem ?? existing.restockItem;
  const nextProductId = input.productId !== undefined ? input.productId : existing.productId;
  const shouldRestockNow =
    !existing.restockedAt &&
    (nextStatus === "received" || nextStatus === "resolved") &&
    nextRestockItem &&
    Boolean(nextProductId);

  const values: Partial<typeof orderReturns.$inferInsert> = {
    updatedAt: now,
  };
  if (input.status !== undefined) values.status = input.status;
  if (input.reason !== undefined) values.reason = input.reason;
  if (input.exchangeVariant !== undefined) values.exchangeVariant = input.exchangeVariant?.trim() || null;
  if (input.restockItem !== undefined) values.restockItem = input.restockItem;
  if (input.refundAmount !== undefined) values.refundAmount = input.refundAmount ?? null;
  if (input.notes !== undefined) values.notes = input.notes?.trim() || null;
  if (input.productId !== undefined) values.productId = input.productId?.trim() || null;

  // Claim the restock with a conditional update (restocked_at IS NULL) so two
  // concurrent "Mark received/resolved" requests can never add stock twice.
  let restocked = false;
  if (shouldRestockNow) {
    const claimed = await database
      .update(orderReturns)
      .set({ ...values, restockedAt: now })
      .where(
        and(
          eq(orderReturns.userId, userId),
          eq(orderReturns.id, returnId),
          isNull(orderReturns.restockedAt),
        ),
      )
      .returning({ productId: orderReturns.productId, quantity: orderReturns.quantity });

    const claim = claimed[0];
    if (claim?.productId) {
      restocked = true;
      await database
        .update(products)
        .set({
          stock: sql`${products.stock} + ${claim.quantity}`,
          updatedAt: now,
        })
        .where(
          and(
            eq(products.userId, userId),
            eq(products.id, claim.productId),
            sql`${products.stock} IS NOT NULL`,
          ),
        );
    } else if (claim) {
      restocked = true;
    }
  }

  const [updated] = restocked
    ? await database
        .select()
        .from(orderReturns)
        .where(and(eq(orderReturns.userId, userId), eq(orderReturns.id, returnId)))
        .limit(1)
    : await database
        .update(orderReturns)
        .set(values)
        .where(and(eq(orderReturns.userId, userId), eq(orderReturns.id, returnId)))
        .returning();

  if (!updated) return null;
  return serializeOrderReturn(updated);
}

export async function deleteReturn(userId: string, returnId: string): Promise<boolean> {
  const database = requireDb();
  await ensureReturnsSchema();
  const deleted = await database
    .delete(orderReturns)
    .where(and(eq(orderReturns.userId, userId), eq(orderReturns.id, returnId)))
    .returning({ id: orderReturns.id });

  return deleted.length > 0;
}

export function ordersToCsv(orderList: Order[]): string {
  const headers = [
    "Order ID",
    "Status",
    "Customer Name",
    "Customer Phone",
    "Items",
    "Delivery Address",
    "Payment Method",
    "Summary",
    "Missing Info",
    "Confidence %",
    "Received At",
    "Confirmed At",
  ];

  const rows = orderList.map((order) => {
    const itemsText = order.items
      .map(
        (item) =>
          `${item.quantity}x ${item.itemName}${item.variant ? ` (${item.variant})` : ""}${item.notes ? ` - ${item.notes}` : ""}`,
      )
      .join("; ");

    return [
      order.id,
      order.status,
      order.customerName,
      order.customerPhone,
      itemsText,
      order.deliveryAddress ?? "",
      order.paymentMethod ?? "",
      order.summary,
      order.missingInformation.join("; "),
      Math.round(order.confidence * 100),
      order.receivedAt,
      order.confirmedAt ?? "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return [headers.join(","), ...rows].join("\r\n");
}
