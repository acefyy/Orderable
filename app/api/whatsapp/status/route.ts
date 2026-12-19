import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import {
  getMonitoredChats,
  getOrCreateWhatsAppSession,
  getWhatsAppSummary,
  updateWhatsAppSettings,
} from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { getWorkerSessionStatus } from "@/lib/whatsapp/worker-client";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const settingsSchema = z.object({
  autoMonitorNewChats: z.boolean(),
});

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const userId = session.user.id;
    const workerSnapshot = await getWorkerSessionStatus(userId);

    if (workerSnapshot && db) {
      const dbSession = await getOrCreateWhatsAppSession(userId);
      const shouldSync =
        workerSnapshot.status !== dbSession.connectionStatus ||
        workerSnapshot.qrCode !== dbSession.qrCode ||
        workerSnapshot.pairingCode !== dbSession.pairingCode ||
        workerSnapshot.lastError !== dbSession.lastError ||
        (workerSnapshot.phoneNumber && workerSnapshot.phoneNumber !== dbSession.phoneNumber);

      if (shouldSync) {
        await db
          .update(whatsappSessions)
          .set({
            connectionStatus: workerSnapshot.status,
            qrCode: workerSnapshot.qrCode,
            pairingCode: workerSnapshot.pairingCode,
            phoneNumber: workerSnapshot.phoneNumber ?? dbSession.phoneNumber,
            displayName: workerSnapshot.displayName ?? dbSession.displayName,
            lastError: workerSnapshot.lastError,
            lastConnectedAt: workerSnapshot.lastConnectedAt
              ? new Date(workerSnapshot.lastConnectedAt)
              : dbSession.lastConnectedAt,
            updatedAt: new Date(),
          })
          .where(eq(whatsappSessions.id, dbSession.id));
      }
    }

    const [whatsapp, chats] = await Promise.all([
      getWhatsAppSummary(userId),
      getMonitoredChats(userId),
    ]);

    return NextResponse.json({
      session: whatsapp,
      chats,
      workerReachable: Boolean(workerSnapshot?.reachable),
    });
  } catch (error) {
    return handleRouteError("Failed to load WhatsApp status", error);
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = settingsSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid WhatsApp settings" }, { status: 400 });
  }

  try {
    const updated = await updateWhatsAppSettings(session.user.id, parsed.data);
    return NextResponse.json({ session: updated });
  } catch (error) {
    return handleRouteError("Failed to update WhatsApp settings", error);
  }
}
