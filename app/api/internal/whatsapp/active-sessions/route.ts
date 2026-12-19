import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { whatsappSessions } from "@/lib/db/schema";
import { verifyWorkerRequest } from "@/lib/security/worker-auth";
import { handleRouteError } from "@/lib/api/response";

export async function GET(request: Request) {
  const authError = verifyWorkerRequest(request);
  if (authError) return authError;

  if (!db) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  try {
    const rows = await db
      .select({ userId: whatsappSessions.userId })
      .from(whatsappSessions)
      .where(inArray(whatsappSessions.connectionStatus, ["connected", "reconnecting"]));

    return NextResponse.json({ userIds: rows.map((row) => row.userId) });
  } catch (error) {
    return handleRouteError("Failed to load active WhatsApp sessions", error);
  }
}
