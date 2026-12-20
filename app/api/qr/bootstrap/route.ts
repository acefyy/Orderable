import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import { getOrCreateQrWorkspace, getOrCreateWhatsAppSession, getWhatsAppSummary } from "@/lib/data";
import {
  QR_BOOTSTRAP_COOKIE,
  createBootstrapToken,
  createQrBrowserSession,
  setQrBootstrapCookie,
  setQrSessionCookie,
} from "@/lib/qr-auth";
import { isWebAppConfigured } from "@/lib/env";
import { startWorkerConnection } from "@/lib/whatsapp/worker-client";

export async function POST(request: Request) {
  if (!isWebAppConfigured()) {
    return NextResponse.json(
      { error: "Server environment is not configured. Set DATABASE_URL and QR_AUTH_SECRET." },
      { status: 503 },
    );
  }

  try {
    const workspace = await getOrCreateQrWorkspace();
    const dbSession = await getOrCreateWhatsAppSession(workspace.id);
    const result = await startWorkerConnection(workspace.id);

    if (db) {
      if (result.ok) {
        await db
          .update(whatsappSessions)
          .set({
            connectionStatus: result.session.status,
            qrCode: result.session.qrCode,
            pairingCode: result.session.pairingCode,
            phoneNumber: result.session.phoneNumber ?? dbSession.phoneNumber,
            displayName: result.session.displayName ?? dbSession.displayName,
            lastError: result.session.lastError,
            lastConnectedAt: result.session.lastConnectedAt
              ? new Date(result.session.lastConnectedAt)
              : dbSession.lastConnectedAt,
            updatedAt: new Date(),
          })
          .where(eq(whatsappSessions.id, dbSession.id));
      } else {
        await db
          .update(whatsappSessions)
          .set({ lastError: result.error, updatedAt: new Date() })
          .where(eq(whatsappSessions.id, dbSession.id));
      }
    }

    const bootstrapToken = createBootstrapToken(workspace.id);
    const connected = result.ok && result.session.status === "connected";
    const response = NextResponse.json({
      session: await getWhatsAppSummary(workspace.id),
      workerReachable: result.ok ? true : result.reachable,
      authenticated: connected,
    });

    if (connected) {
      const browserToken = await createQrBrowserSession(workspace.id, request);
      setQrSessionCookie(response, browserToken);
      response.cookies.set(QR_BOOTSTRAP_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
    } else {
      setQrBootstrapCookie(response, bootstrapToken);
    }

    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not start QR connection." },
      { status: 500 },
    );
  }
}
