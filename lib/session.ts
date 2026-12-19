import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isWebAppConfigured } from "@/lib/env";
import type { SellerUser } from "@/lib/types";

export type ActiveSession = {
  user: SellerUser;
  sessionId: string;
};

export async function getServerSession(): Promise<ActiveSession | null> {
  if (!auth) return null;
  const result = await auth.api.getSession({
    headers: await headers(),
  });
  if (!result?.user || !result?.session) return null;
  return {
    sessionId: result.session.id,
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      image: result.user.image ?? null,
    },
  };
}

export async function requirePageSession(): Promise<ActiveSession> {
  if (!isWebAppConfigured()) {
    redirect("/setup");
  }
  const session = await getServerSession();
  if (!session) {
    redirect("/sign-in");
  }
  return session;
}

export async function requireApiSession(): Promise<
  { session: ActiveSession; errorResponse: null } | { session: null; errorResponse: NextResponse }
> {
  if (!isWebAppConfigured() || !auth) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Server environment is not configured. Set DATABASE_URL and BETTER_AUTH_SECRET." },
        { status: 503 },
      ),
    };
  }
  const session = await getServerSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { session, errorResponse: null };
}
