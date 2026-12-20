import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { isWebAppConfigured } from "@/lib/env";
import { getServerQrSession } from "@/lib/qr-auth";
import type { SellerUser } from "@/lib/types";

export type ActiveSession = {
  user: SellerUser;
  sessionId: string;
};

export async function getServerSession(): Promise<ActiveSession | null> {
  if (!isWebAppConfigured()) return null;
  const user = await getServerQrSession();
  if (!user) return null;
  return { sessionId: user.id, user };
}

export async function requirePageSession(): Promise<ActiveSession> {
  if (!isWebAppConfigured()) {
    redirect("/setup");
  }
  const session = await getServerSession();
  if (!session) {
    redirect("/setup");
  }
  return session;
}

export async function requireApiSession(): Promise<
  { session: ActiveSession; errorResponse: null } | { session: null; errorResponse: NextResponse }
> {
  if (!isWebAppConfigured()) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Server environment is not configured. Set DATABASE_URL and QR_AUTH_SECRET." },
        { status: 503 },
      ),
    };
  }
  const session = await getServerSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "WhatsApp QR connection required" }, { status: 401 }),
    };
  }
  return { session, errorResponse: null };
}
