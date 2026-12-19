import { NextResponse } from "next/server";

export function handleRouteError(context: string, error: unknown, status = 500): NextResponse {
  console.error(`[api] ${context}:`, error);
  const detail =
    process.env.NODE_ENV !== "production" && error instanceof Error && error.message
      ? error.message
      : null;
  return NextResponse.json(
    { error: detail ? `${context}: ${detail}` : `${context}. Please try again.` },
    { status },
  );
}
