import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/data";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const data = await getDashboardData(session.user.id);
    return NextResponse.json(data);
  } catch (error) {
    return handleRouteError("Failed to load dashboard", error);
  }
}
