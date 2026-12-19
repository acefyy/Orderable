import { NextResponse } from "next/server";
import { z } from "zod";
import { ingestWhatsAppMessage } from "@/lib/orders/ingest";
import { verifyWorkerRequest } from "@/lib/security/worker-auth";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const ingestSchema = z.object({
  userId: z.string().min(1),
  chatId: z.string().min(1),
  whatsappMessageId: z.string().min(1),
  customerName: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  content: z.string().min(1),
  direction: z.enum(["incoming", "outgoing"]).default("incoming"),
  messageType: z.string().default("text"),
  timestamp: z.string().optional(),
});

export async function POST(request: Request) {
  const authError = verifyWorkerRequest(request);
  if (authError) return authError;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = ingestSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid incoming message payload" }, { status: 400 });
  }

  try {
    const result = await ingestWhatsAppMessage(parsed.data);
    if (result.action === "failed" && parsed.data.messageType !== "unsupported_media") {
      // Transient AI/network failures remain in the durable worker outbox for retry.
      return NextResponse.json(
        { ok: false, error: result.error ?? "AI extraction failed", result },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return handleRouteError("Failed to ingest WhatsApp message", error);
  }
}
