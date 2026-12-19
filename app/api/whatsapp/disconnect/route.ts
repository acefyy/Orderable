import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import { getOrCreateWhatsAppSession, getWhatsAppSummary } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { disconnectWorkerSession } from "@/lib/whatsapp/worker-client";
import { handleRouteError } from "@/lib/api/response";

export async function POST() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const userId = session.user.id;
    const dbSession = await getOrCreateWhatsAppSession(userId);
    const workerResult = await disconnectWorkerSession(userId);
    if (!workerResult.ok) {
      return NextResponse.json(
        {
          error: "WhatsApp disconnect could not be confirmed. Your connection is unchanged; retry when the worker is available.",
          workerReachable: workerResult.reachable,
        },
        { status: 503 },
      );
    }

    if (db) {
      await db
        .update(whatsappSessions)
        .set({
          connectionStatus: "disconnected",
          qrCode: null,
          pairingCode: null,
          phoneNumber: null,
          displayName: null,
          lastError: null,
          updatedAt: new Date(),
        })
        .where(eq(whatsappSessions.id, dbSession.id));
    }

    const updated = await getWhatsAppSummary(userId);
    return NextResponse.json({
      session: updated,
      workerReachable: true,
    });
  } catch (error) {
    return handleRouteError("Failed to disconnect WhatsApp", error);
  }
}
