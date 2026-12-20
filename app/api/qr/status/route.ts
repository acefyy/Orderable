import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import { getMonitoredChats, getOrCreateWhatsAppSession, getWhatsAppSummary } from "@/lib/data";
import {
  QR_BOOTSTRAP_COOKIE,
  createQrBrowserSession,
  readBootstrapToken,
  setQrSessionCookie,
} from "@/lib/qr-auth";
import { getWorkerSessionStatus } from "@/lib/whatsapp/worker-client";

export async function GET(request: Request) {
  const bootstrap = readBootstrapToken(request.headers.get("cookie")?.match(/(?:^|; )orderable_qr_bootstrap=([^;]+)/)?.[1]);
  if (!bootstrap) {
    return NextResponse.json({ error: "QR connection has expired. Start again." }, { status: 401 });
  }

  try {
    const workerSnapshot = await getWorkerSessionStatus(bootstrap.workspaceId);
    const dbSession = await getOrCreateWhatsAppSession(bootstrap.workspaceId);

    if (workerSnapshot && db) {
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

    const [session, chats] = await Promise.all([
      getWhatsAppSummary(bootstrap.workspaceId),
      getMonitoredChats(bootstrap.workspaceId),
    ]);
    const connected = session.connectionStatus === "connected";
    const response = NextResponse.json({
      session,
      chats,
      workerReachable: Boolean(workerSnapshot?.reachable),
      authenticated: connected,
    });

    if (connected) {
      const browserToken = await createQrBrowserSession(bootstrap.workspaceId, request);
      setQrSessionCookie(response, browserToken);
      response.cookies.set(QR_BOOTSTRAP_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
    }

    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load QR connection status." },
      { status: 500 },
    );
  }
}
