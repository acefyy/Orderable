import { NextResponse } from "next/server";
import { getWhatsAppFailureMessages } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const rawLimit = new URL(request.url).searchParams.get("limit");
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json({ error: "limit must be an integer from 1 to 100" }, { status: 400 });
  }

  try {
    return NextResponse.json(await getWhatsAppFailureMessages(session.user.id, limit));
  } catch (error) {
    return handleRouteError("Failed to load WhatsApp messages requiring attention", error);
  }
}
