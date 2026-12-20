import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "needs_information",
  "confirmed",
  "rejected",
]);
export const messageDirectionEnum = pgEnum("message_direction", ["incoming", "outgoing"]);
export const processingStatusEnum = pgEnum("processing_status", [
  "awaiting_processing",
  "processed",
  "failed",
]);
export const connectionStatusEnum = pgEnum("connection_status", [
  "disconnected",
  "connecting",
  "qr_ready",
  "connected",
  "reconnecting",
  "error",
]);
export const returnReasonEnum = pgEnum("return_reason", [
  "size_exchange",
  "damaged_item",
  "refused_cod",
  "wrong_item",
  "other",
]);
export const returnStatusEnum = pgEnum("return_status", [
  "requested",
  "approved",
  "received",
  "resolved",
  "rejected",
]);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ...timestamps,
});

export const qrSession = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const whatsappSessions = pgTable(
  "whatsapp_sessions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    phoneNumber: text("phone_number"),
    displayName: text("display_name"),
    connectionStatus: connectionStatusEnum("connection_status").notNull().default("disconnected"),
    qrCode: text("qr_code"),
    pairingCode: text("pairing_code"),
    lastError: text("last_error"),
    autoMonitorNewChats: boolean("auto_monitor_new_chats").notNull().default(true),
    lastConnectedAt: timestamp("last_connected_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index("whatsapp_sessions_status_idx").on(table.connectionStatus)],
);

export const monitoredChats = pgTable(
  "monitored_chats",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    whatsappSessionId: text("whatsapp_session_id")
      .notNull()
      .references(() => whatsappSessions.id, { onDelete: "cascade" }),
    chatId: text("chat_id").notNull(),
    contactName: text("contact_name"),
    phoneNumber: text("phone_number"),
    lastMessage: text("last_message"),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    isMonitored: boolean("is_monitored").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("monitored_chats_user_session_chat_idx").on(
      table.userId,
      table.whatsappSessionId,
      table.chatId,
    ),
    index("monitored_chats_monitored_idx").on(table.userId, table.isMonitored),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    whatsappSessionId: text("whatsapp_session_id").references(() => whatsappSessions.id, {
      onDelete: "set null",
    }),
    chatId: text("chat_id").notNull(),
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("conversations_user_chat_idx").on(table.userId, table.chatId),
    index("conversations_user_last_message_idx").on(table.userId, table.lastMessageAt),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    whatsappMessageId: text("whatsapp_message_id").notNull(),
    direction: messageDirectionEnum("direction").notNull().default("incoming"),
    messageType: text("message_type").notNull().default("text"),
    content: text("content").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
    processingStatus: processingStatusEnum("processing_status").notNull().default("awaiting_processing"),
    processingError: text("processing_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("messages_user_whatsapp_id_idx").on(table.userId, table.whatsappMessageId),
    index("messages_conversation_timestamp_idx").on(table.conversationId, table.timestamp),
    index("messages_processing_status_idx").on(table.userId, table.processingStatus, table.timestamp),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull().default("pending"),
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    deliveryAddress: text("delivery_address"),
    paymentMethod: text("payment_method"),
    confidence: real("confidence").notNull().default(0),
    aiSummary: text("ai_summary").notNull(),
    suggestedReply: text("suggested_reply"),
    missingInformation: text("missing_information")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
  },
  (table) => [
    index("orders_user_status_created_idx").on(table.userId, table.status, table.createdAt),
    index("orders_conversation_status_idx").on(table.conversationId, table.status),
  ],
);

export const products = pgTable(
  "products",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sku: text("sku"),
    category: text("category"),
    price: integer("price"),
    stock: integer("stock"),
    variants: text("variants")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    index("products_user_active_idx").on(table.userId, table.isActive),
    index("products_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    itemName: text("item_name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    variant: text("variant"),
    notes: text("notes"),
  },
  (table) => [index("order_items_order_id_idx").on(table.orderId)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    previousValue: jsonb("previous_value"),
    newValue: jsonb("new_value"),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("order_events_user_created_idx").on(table.userId, table.createdAt)],
);

export const orderReturns = pgTable(
  "order_returns",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    itemName: text("item_name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    variant: text("variant"),
    exchangeVariant: text("exchange_variant"),
    reason: returnReasonEnum("reason").notNull().default("size_exchange"),
    status: returnStatusEnum("status").notNull().default("requested"),
    restockItem: boolean("restock_item").notNull().default(true),
    restockedAt: timestamp("restocked_at", { withTimezone: true }),
    refundAmount: integer("refund_amount"),
    notes: text("notes"),
    ...timestamps,
  },
  (table) => [
    index("order_returns_user_status_idx").on(table.userId, table.status, table.createdAt),
    index("order_returns_order_idx").on(table.userId, table.orderId),
  ],
);

export const userRelations = relations(user, ({ many }) => ({
  whatsappSessions: many(whatsappSessions),
  conversations: many(conversations),
  orders: many(orders),
  products: many(products),
  orderReturns: many(orderReturns),
}));

export const conversationRelations = relations(conversations, ({ many, one }) => ({
  user: one(user, { fields: [conversations.userId], references: [user.id] }),
  messages: many(messages),
  orders: many(orders),
}));

export const orderRelations = relations(orders, ({ many, one }) => ({
  user: one(user, { fields: [orders.userId], references: [user.id] }),
  conversation: one(conversations, { fields: [orders.conversationId], references: [conversations.id] }),
  items: many(orderItems),
  events: many(orderEvents),
}));

export const orderItemRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const messageRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
}));

export const whatsappSessionRelations = relations(whatsappSessions, ({ many, one }) => ({
  user: one(user, { fields: [whatsappSessions.userId], references: [user.id] }),
  monitoredChats: many(monitoredChats),
  conversations: many(conversations),
}));

export const monitoredChatRelations = relations(monitoredChats, ({ one }) => ({
  user: one(user, { fields: [monitoredChats.userId], references: [user.id] }),
  session: one(whatsappSessions, {
    fields: [monitoredChats.whatsappSessionId],
    references: [whatsappSessions.id],
  }),
}));

export const orderEventRelations = relations(orderEvents, ({ one }) => ({
  user: one(user, { fields: [orderEvents.userId], references: [user.id] }),
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export const orderReturnRelations = relations(orderReturns, ({ one }) => ({
  user: one(user, { fields: [orderReturns.userId], references: [user.id] }),
  order: one(orders, { fields: [orderReturns.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderReturns.productId], references: [products.id] }),
}));
