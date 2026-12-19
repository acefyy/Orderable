import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import { getOrCreateWhatsAppSession, getWhatsAppSummary } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { startWorkerConnection } from "@/lib/whatsapp/worker-client";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

const connectSchema = z
  .object({
    phoneNumber: z.string().trim().min(8).max(20).optional(),
  })
  .optional();

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = connectSchema.safeParse(body.data ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid WhatsApp phone number including country code (e.g. 923001234567)." },
      { status: 400 },
    );
  }

  try {
    const userId = session.user.id;
    const dbSession = await getOrCreateWhatsAppSession(userId);
    const result = await startWorkerConnection(userId, {
      phoneNumber: parsed.data?.phoneNumber,
    });

    if (!result.ok) {
      if (db) {
        await db
          .update(whatsappSessions)
          .set({
            lastError: result.error,
            updatedAt: new Date(),
          })
          .where(eq(whatsappSessions.id, dbSession.id));
      }
      return NextResponse.json(
        { error: result.error, workerReachable: result.reachable },
        { status: result.reachable ? 502 : 503 },
      );
    }

    if (db) {
      await db
        .update(whatsappSessions)
        .set({
          connectionStatus: result.session.status,
          qrCode: result.session.qrCode,
          pairingCode: result.session.pairingCode,
          phoneNumber: result.session.phoneNumber ?? dbSession.phoneNumber,
          displayName: result.session.displayName ?? dbSession.displayName,
          lastError: result.session.lastError,
          updatedAt: new Date(),
        })
        .where(eq(whatsappSessions.id, dbSession.id));
    }

    const updated = await getWhatsAppSummary(userId);
    return NextResponse.json({ session: updated, workerReachable: true });
  } catch (error) {
    return handleRouteError("Failed to start WhatsApp connection", error);
  }
}
