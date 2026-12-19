import { NextResponse } from "next/server";
import { z } from "zod";
import { processIncomingMessage } from "@/lib/ai/processor";
import { ingestWhatsAppMessage } from "@/lib/orders/ingest";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";
import { checkRateLimit } from "@/lib/security/rate-limit";

const requestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  customerName: z.string().trim().max(120).optional(),
  customerPhone: z.string().trim().max(40).optional(),
  saveToInbox: z.boolean().default(false),
});

// Each call spends Groq tokens, so cap per seller.
const SIMULATE_RATE_LIMIT = { limit: 20, windowMs: 60_000 };

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const limit = checkRateLimit(`simulate:${session.user.id}`, SIMULATE_RATE_LIMIT);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many AI test requests. Try again in ${limit.retryAfterSeconds}s.` },
      {
        status: 429,
        headers: { "retry-after": String(limit.retryAfterSeconds) },
      },
    );
  }

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = requestSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a message to test with Groq AI." }, { status: 400 });
  }

  const { message, customerName, customerPhone, saveToInbox } = parsed.data;

  try {
    if (saveToInbox) {
      const cleanPhone = (customerPhone || "+923001234567").replace(/\s+/g, "");
      const phoneDigits = cleanPhone.replace(/\D/g, "") || "923001234567";
      const result = await ingestWhatsAppMessage({
        userId: session.user.id,
        chatId: `sim:${phoneDigits}`,
        whatsappMessageId: `sim_${crypto.randomUUID()}`,
        customerName: customerName || "Test Customer",
        customerPhone: cleanPhone,
        content: message,
        direction: "incoming",
        messageType: "text",
        skipMonitoringCheck: true,
      });

      if (result.action === "failed") {
        return NextResponse.json({ error: result.error ?? "Groq extraction failed" }, { status: 502 });
      }

      return NextResponse.json({
        output: result.extraction,
        persisted: Boolean(result.orderId),
        orderId: result.orderId ?? null,
        action: result.action,
      });
    }

    const output = await processIncomingMessage({
      messageId: `test_${crypto.randomUUID()}`,
      chatId: "sim:preview",
      customerName: customerName || null,
      customerPhone: customerPhone || null,
      content: message,
    });

    return NextResponse.json({
      output,
      persisted: false,
      orderId: null,
      action: output.isOrder ? "preview_order" : "no_order",
    });
  } catch (error) {
    // Groq failures are upstream errors, so report 502 rather than a generic 500.
    return handleRouteError("Groq AI extraction failed", error, 502);
  }
}
