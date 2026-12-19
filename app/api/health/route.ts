import { NextResponse } from "next/server";
import { isWebAppConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "web",
    configured: isWebAppConfigured(),
    timestamp: new Date().toISOString(),
  });
}
