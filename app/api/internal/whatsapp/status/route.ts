import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import { getOrCreateWhatsAppSession } from "@/lib/data";
import { verifyWorkerRequest } from "@/lib/security/worker-auth";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const statusSchema = z.object({
  userId: z.string().min(1),
  status: z.enum(["disconnected", "connecting", "qr_ready", "connected", "reconnecting", "error"]),
  qrCode: z.string().nullable().optional(),
  pairingCode: z.string().nullable().optional(),
  phoneNumber: z.string().nullable().optional(),
  displayName: z.string().nullable().optional(),
  lastConnectedAt: z.string().nullable().optional(),
  lastError: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  const authError = verifyWorkerRequest(request);
  if (authError) return authError;

  if (!db) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = statusSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status payload" }, { status: 400 });
  }

  try {
    const { userId, status, qrCode, pairingCode, phoneNumber, displayName, lastConnectedAt, lastError } =
      parsed.data;

    const session = await getOrCreateWhatsAppSession(userId);
    await db
      .update(whatsappSessions)
      .set({
        connectionStatus: status,
        qrCode: qrCode ?? null,
        pairingCode: pairingCode ?? null,
        phoneNumber: phoneNumber !== undefined ? phoneNumber : session.phoneNumber,
        displayName: displayName !== undefined ? displayName : session.displayName,
        lastConnectedAt: lastConnectedAt ? new Date(lastConnectedAt) : session.lastConnectedAt,
        lastError: lastError ?? null,
        updatedAt: new Date(),
      })
      .where(eq(whatsappSessions.id, session.id));

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError("Failed to update WhatsApp status", error);
  }
}
