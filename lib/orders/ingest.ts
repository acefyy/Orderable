import { and, desc, eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/lib/db";
import {
  conversations,
  messages,
  monitoredChats,
  orderEvents,
  orderItems,
  orders,
} from "@/lib/db/schema";
import { getOrCreateWhatsAppSession } from "@/lib/data";
import { processIncomingMessage, type ActiveOrderContext } from "@/lib/ai/processor";
import { buildAiHistory } from "@/lib/orders/processing";
import type { AiExtraction } from "@/lib/ai/schema";

export type IngestMessageInput = {
  userId: string;
  chatId: string;
  whatsappMessageId: string;
  customerName?: string | null;
  customerPhone?: string | null;
  content: string;
  direction?: "incoming" | "outgoing";
  messageType?: string;
  timestamp?: string | Date;
  skipMonitoringCheck?: boolean;
};

export type IngestResult = {
  duplicate?: boolean;
  ignored?: boolean;
  reason?: string;
  conversationId?: string;
  messageId?: string;
  orderId?: string | null;
  action:
    | "duplicate"
    | "ignored_muted"
    | "stored_outgoing"
    | "no_order"
    | "order_created"
    | "order_updated"
    | "cancellation_flagged"
    | "failed";
  extraction?: AiExtraction | null;
  error?: string;
};

export function formatPhoneFromChatId(chatId: string, providedPhone?: string | null): string | null {
  if (providedPhone?.trim()) return providedPhone.trim();
  // Only @s.whatsapp.net / @c.us JIDs carry a phone number. @lid JIDs are
  // internal WhatsApp identifiers and must never be shown as a phone number.
  const match = chatId.match(/^(\d+)(?::\d+)?@(?:s\.whatsapp\.net|c\.us)$/);
  if (!match) return null;
  return `+${match[1]}`;
}

export async function ingestWhatsAppMessage(input: IngestMessageInput): Promise<IngestResult> {
  if (!db) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const content = input.content.trim();
  const unsupportedMedia = input.messageType === "unsupported_media";
  if (!content) {
    return { ignored: true, reason: "Empty message", action: "no_order" };
  }

  const direction = input.direction ?? "incoming";
  const messageTimestamp =
    input.timestamp instanceof Date
      ? input.timestamp
      : input.timestamp
        ? new Date(input.timestamp)
        : new Date();
  const validTimestamp = Number.isNaN(messageTimestamp.getTime()) ? new Date() : messageTimestamp;

  // Deduplicate by (userId, whatsappMessageId). Failed extractions may be
  // retried by the worker, so allow those through to run AI again.
  const existingMessage = await db
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      processingStatus: messages.processingStatus,
    })
    .from(messages)
    .where(
      and(eq(messages.userId, input.userId), eq(messages.whatsappMessageId, input.whatsappMessageId)),
    )
    .limit(1);

  const retryMessage =
    existingMessage[0]?.processingStatus === "failed" ||
    existingMessage[0]?.processingStatus === "awaiting_processing"
      ? existingMessage[0]
      : null;
  if (existingMessage[0] && !retryMessage) {
    return {
      duplicate: true,
      messageId: existingMessage[0].id,
      conversationId: existingMessage[0].conversationId,
      action: "duplicate",
    };
  }

  const session = await getOrCreateWhatsAppSession(input.userId);
  const resolvedPhone = formatPhoneFromChatId(input.chatId, input.customerPhone);
  const resolvedName = input.customerName?.trim() || null;

  // Upsert monitored chat entry (defaulting new 1-to-1 chats to session.autoMonitorNewChats)
  let isMonitored = session.autoMonitorNewChats;
  if (!input.chatId.startsWith("sim:")) {
    const existingChat = await db
      .select()
      .from(monitoredChats)
      .where(
        and(
          eq(monitoredChats.userId, input.userId),
          eq(monitoredChats.whatsappSessionId, session.id),
          eq(monitoredChats.chatId, input.chatId),
        ),
      )
      .limit(1);

    if (existingChat[0]) {
      isMonitored = existingChat[0].isMonitored;
      await db
        .update(monitoredChats)
        .set({
          contactName: resolvedName ?? existingChat[0].contactName,
          phoneNumber: resolvedPhone ?? existingChat[0].phoneNumber,
          lastMessage: isMonitored ? content.slice(0, 280) : existingChat[0].lastMessage,
          lastMessageAt: validTimestamp,
          updatedAt: new Date(),
        })
        .where(eq(monitoredChats.id, existingChat[0].id));
    } else {
      isMonitored = session.autoMonitorNewChats;
      await db
        .insert(monitoredChats)
        .values({
          userId: input.userId,
          whatsappSessionId: session.id,
          chatId: input.chatId,
          contactName: resolvedName,
          phoneNumber: resolvedPhone,
          lastMessage: isMonitored ? content.slice(0, 280) : null,
          lastMessageAt: validTimestamp,
          isMonitored,
        })
        .onConflictDoNothing();
    }
  }

  // Upsert conversation
  const existingConv = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.userId, input.userId), eq(conversations.chatId, input.chatId)))
    .limit(1);

  let conversationId: string;
  if (existingConv[0]) {
    conversationId = existingConv[0].id;
    await db
      .update(conversations)
      .set({
        customerName: resolvedName ?? existingConv[0].customerName,
        customerPhone: resolvedPhone ?? existingConv[0].customerPhone,
        lastMessageAt: validTimestamp,
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, conversationId));
  } else {
    const [createdConv] = await db
      .insert(conversations)
      .values({
        userId: input.userId,
        whatsappSessionId: session.id,
        chatId: input.chatId,
        customerName: resolvedName,
        customerPhone: resolvedPhone,
        lastMessageAt: validTimestamp,
      })
      .returning();
    conversationId = createdConv.id;
  }

  // Muted messages do not enter message storage or AI history. Keep only chat metadata.
  if (direction === "incoming" && !isMonitored && !input.skipMonitoringCheck) {
    return {
      ignored: true,
      reason: "Chat monitoring is turned off for this contact.",
      conversationId,
      action: "ignored_muted",
    };
  }

  // Unsupported media is retained as a generic manual-review marker and never reaches AI.
  const unsupportedError = unsupportedMedia ? "Unsupported WhatsApp media requires manual review." : null;

  // Store the message; retries reuse the existing row so the unique WhatsApp ID remains stable.
  let storedMessage: { id: string };
  if (retryMessage) {
    const [updatedMessage] = await db
      .update(messages)
      .set({
        conversationId,
        direction,
        messageType: input.messageType ?? "text",
        content,
        timestamp: validTimestamp,
        processingStatus: direction === "outgoing" ? "processed" : unsupportedError ? "failed" : "awaiting_processing",
        processingError: unsupportedError,
      })
      .where(eq(messages.id, retryMessage.id))
      .returning({ id: messages.id });
    storedMessage = updatedMessage;
  } else {
    const [insertedMessage] = await db
      .insert(messages)
      .values({
        userId: input.userId,
        conversationId,
        whatsappMessageId: input.whatsappMessageId,
        direction,
        messageType: input.messageType ?? "text",
        content,
        timestamp: validTimestamp,
        processingStatus: direction === "outgoing" ? "processed" : unsupportedError ? "failed" : "awaiting_processing",
        processingError: unsupportedError,
      })
      .returning({ id: messages.id });
    storedMessage = insertedMessage;
  }

  if (direction === "outgoing") {
    return {
      conversationId,
      messageId: storedMessage.id,
      action: "stored_outgoing",
    };
  }

  if (unsupportedMedia) {
    return {
      conversationId,
      messageId: storedMessage.id,
      action: "failed",
      error: unsupportedError ?? "Unsupported media requires manual review.",
    };
  }

  if (!isMonitored && !input.skipMonitoringCheck) {
    await db
      .update(messages)
      .set({ processingStatus: "processed" })
      .where(eq(messages.id, storedMessage.id));
    return {
      ignored: true,
      reason: "Chat monitoring is turned off for this contact.",
      conversationId,
      messageId: storedMessage.id,
      action: "ignored_muted",
    };
  }

  // Gather recent conversation history + active open order
  const [recentMessages, activeOrderRows] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(and(eq(messages.userId, input.userId), eq(messages.conversationId, conversationId)))
      .orderBy(desc(messages.timestamp))
      .limit(12),
    db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.userId, input.userId),
          eq(orders.conversationId, conversationId),
          inArray(orders.status, ["pending", "needs_information"]),
        ),
      )
      .orderBy(desc(orders.updatedAt))
      .limit(1),
  ]);

  const activeOrderRow = activeOrderRows[0] ?? null;
  let activeOrderContext: ActiveOrderContext | null = null;
  if (activeOrderRow) {
    const activeItems = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, activeOrderRow.id));
    activeOrderContext = {
      id: activeOrderRow.id,
      status: activeOrderRow.status,
      customerName: activeOrderRow.customerName,
      deliveryAddress: activeOrderRow.deliveryAddress,
      paymentMethod: activeOrderRow.paymentMethod,
      summary: activeOrderRow.aiSummary,
      missingInformation: activeOrderRow.missingInformation,
      items: activeItems.map((item) => ({
        itemName: item.itemName,
        quantity: item.quantity,
        variant: item.variant,
        notes: item.notes,
      })),
    };
  }

  const orderedHistory = buildAiHistory(recentMessages);

  let extraction: AiExtraction;
  try {
    extraction = await processIncomingMessage(
      {
        messageId: input.whatsappMessageId,
        chatId: input.chatId,
        customerName: resolvedName,
        customerPhone: resolvedPhone,
        content,
        timestamp: validTimestamp.toISOString(),
      },
      orderedHistory,
      activeOrderContext,
    );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "AI extraction failed";
    await db
      .update(messages)
      .set({ processingStatus: "failed", processingError: errorMessage })
      .where(eq(messages.id, storedMessage.id));
    return {
      conversationId,
      messageId: storedMessage.id,
      action: "failed",
      error: errorMessage,
    };
  }

  if (!extraction.isOrder) {
    await db.batch([
      db.update(messages).set({ processingStatus: "processed", processingError: null }).where(eq(messages.id, storedMessage.id)),
    ]);
    return {
      conversationId,
      messageId: storedMessage.id,
      orderId: null,
      action: "no_order",
      extraction,
    };
  }

  const customerName =
    extraction.customerName?.trim() ||
    resolvedName ||
    activeOrderRow?.customerName ||
    existingConv[0]?.customerName ||
    "WhatsApp Customer";

  const customerPhone =
    resolvedPhone || activeOrderRow?.customerPhone || existingConv[0]?.customerPhone || null;

  // Handle cancellation request on existing order
  if (extraction.messageType === "cancellation" && activeOrderRow) {
    const nextMissing = Array.from(
      new Set([...(activeOrderRow.missingInformation ?? []), "Seller review for cancellation"]),
    );
    await db.batch([
      db.update(orders)
        .set({
          status: "needs_information",
          aiSummary: extraction.summary,
          suggestedReply:
            extraction.suggestedReply ??
            "We received your cancellation request. Please confirm if you want us to cancel your order.",
          missingInformation: nextMissing,
          confidence: extraction.confidence,
          lastMessageAt: validTimestamp,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, activeOrderRow.id)),
      db.insert(orderEvents).values({
        userId: input.userId,
        orderId: activeOrderRow.id,
        eventType: "cancellation_requested",
        previousValue: { status: activeOrderRow.status },
        newValue: { status: "needs_information" },
        description: `${customerName} · requested cancellation`,
      }),
      db.update(messages).set({ processingStatus: "processed", processingError: null }).where(eq(messages.id, storedMessage.id)),
    ]);

    return {
      conversationId,
      messageId: storedMessage.id,
      orderId: activeOrderRow.id,
      action: "cancellation_flagged",
      extraction,
    };
  }

  // A cancellation with no active order must never create a brand-new order.
  if (extraction.messageType === "cancellation") {
    await db.batch([
      db.update(messages).set({ processingStatus: "processed", processingError: null }).where(eq(messages.id, storedMessage.id)),
    ]);
    return {
      conversationId,
      messageId: storedMessage.id,
      orderId: null,
      action: "no_order",
      extraction,
    };
  }

  const nextStatus =
    extraction.missingInformation.length > 0 ? ("needs_information" as const) : ("pending" as const);

  // Merge into active open order when it's an update
  if (activeOrderRow && (extraction.isOrderUpdate || extraction.messageType === "order_update")) {
    const mergedAddress = extraction.deliveryAddress?.trim() || activeOrderRow.deliveryAddress;
    const mergedPayment =
      extraction.paymentMethod && extraction.paymentMethod !== "unknown"
        ? extraction.paymentMethod
        : activeOrderRow.paymentMethod;

    const updateStatements: BatchItem<"pg">[] = [
      db.update(orders)
        .set({
          status: nextStatus,
          customerName,
          customerPhone,
          deliveryAddress: mergedAddress,
          paymentMethod: mergedPayment,
          confidence: extraction.confidence,
          aiSummary: extraction.summary,
          suggestedReply: extraction.suggestedReply,
          missingInformation: extraction.missingInformation,
          lastMessageAt: validTimestamp,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, activeOrderRow.id)),
    ];
    if (extraction.items.length > 0) {
      updateStatements.push(
        db.delete(orderItems).where(eq(orderItems.orderId, activeOrderRow.id)),
        db.insert(orderItems).values(
          extraction.items.map((item) => ({
            orderId: activeOrderRow.id,
            itemName: item.name,
            quantity: item.quantity,
            variant: item.variant,
            notes: item.notes,
          })),
        ),
      );
    }
    updateStatements.push(
      db.insert(orderEvents).values({
        userId: input.userId,
        orderId: activeOrderRow.id,
        eventType: nextStatus === "needs_information" ? "needs_information" : "updated",
        previousValue: { status: activeOrderRow.status },
        newValue: { status: nextStatus, missingInformation: extraction.missingInformation },
        description: `${customerName} · ${extraction.summary}`,
      }),
      db.update(messages).set({ processingStatus: "processed", processingError: null }).where(eq(messages.id, storedMessage.id)),
    );
    await db.batch(updateStatements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);

    return {
      conversationId,
      messageId: storedMessage.id,
      orderId: activeOrderRow.id,
      action: "order_updated",
      extraction,
    };
  }

  // Create the order and all dependent rows in one Neon HTTP batch transaction.
  const createdOrderId = crypto.randomUUID();
  const itemSummary =
    extraction.items.length > 0
      ? extraction.items.map((item) => `${item.quantity} ${item.name}`).join(", ")
      : extraction.summary;
  const createStatements: BatchItem<"pg">[] = [
    db.insert(orders).values({
      id: createdOrderId,
      userId: input.userId,
      conversationId,
      status: nextStatus,
      customerName,
      customerPhone,
      deliveryAddress: extraction.deliveryAddress?.trim() || null,
      paymentMethod:
        extraction.paymentMethod && extraction.paymentMethod !== "unknown"
          ? extraction.paymentMethod
          : null,
      confidence: extraction.confidence,
      aiSummary: extraction.summary,
      suggestedReply: extraction.suggestedReply,
      missingInformation: extraction.missingInformation,
      lastMessageAt: validTimestamp,
    }),
  ];
  if (extraction.items.length > 0) {
    createStatements.push(
      db.insert(orderItems).values(
        extraction.items.map((item) => ({
          orderId: createdOrderId,
          itemName: item.name,
          quantity: item.quantity,
          variant: item.variant,
          notes: item.notes,
        })),
      ),
    );
  }
  createStatements.push(
    db.insert(orderEvents).values({
      userId: input.userId,
      orderId: createdOrderId,
      eventType: nextStatus === "needs_information" ? "needs_information" : "detected",
      newValue: {
        status: nextStatus,
        confidence: extraction.confidence,
        missingInformation: extraction.missingInformation,
      },
      description: `${customerName} · ${itemSummary}`,
    }),
    db.update(messages).set({ processingStatus: "processed", processingError: null }).where(eq(messages.id, storedMessage.id)),
  );
  await db.batch(createStatements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);

  return {
    conversationId,
    messageId: storedMessage.id,
    orderId: createdOrderId,
    action: "order_created",
    extraction,
  };
}
