import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { conversations, messages } from "@/lib/db/schema";
import { ingestWhatsAppMessage } from "@/lib/orders/ingest";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;
  if (!db) return NextResponse.json({ error: "Database is unavailable" }, { status: 503 });

  try {
    const { id } = await params;
    const [row] = await db
      .select({
        id: messages.id,
        userId: messages.userId,
        whatsappMessageId: messages.whatsappMessageId,
        chatId: conversations.chatId,
        customerName: conversations.customerName,
        customerPhone: conversations.customerPhone,
        content: messages.content,
        messageType: messages.messageType,
        timestamp: messages.timestamp,
        processingStatus: messages.processingStatus,
      })
      .from(messages)
      .innerJoin(conversations, eq(messages.conversationId, conversations.id))
      .where(
        and(
          eq(messages.id, id),
          eq(messages.userId, session.user.id),
          eq(conversations.userId, session.user.id),
          inArray(messages.processingStatus, ["failed", "awaiting_processing"]),
        ),
      )
      .limit(1);

    if (!row) return NextResponse.json({ error: "Retryable message not found" }, { status: 404 });
    if (row.messageType === "unsupported_media") {
      return NextResponse.json({ error: "Unsupported media requires manual review" }, { status: 409 });
    }

    const result = await ingestWhatsAppMessage({
      userId: row.userId,
      chatId: row.chatId,
      whatsappMessageId: row.whatsappMessageId,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      content: row.content,
      messageType: row.messageType,
      timestamp: row.timestamp,
      skipMonitoringCheck: true,
    });
    if (result.action === "failed") {
      return NextResponse.json({ ok: false, result }, { status: 502 });
    }
    return NextResponse.json({ ok: true, queued: false, result });
  } catch (error) {
    return handleRouteError("Failed to retry WhatsApp message", error);
  }
}
