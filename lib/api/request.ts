import { NextResponse } from "next/server";

export const MAX_JSON_BODY_BYTES = 1024 * 1024;

export type JsonBodyResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse };

/**
 * Reads a JSON request body while rejecting oversized payloads before parsing.
 * Invalid JSON resolves to `data: null` so callers can return a validation error.
 */
export async function readJsonBody(
  request: Request,
  options: { maxBytes?: number } = {},
): Promise<JsonBodyResult> {
  const maxBytes = options.maxBytes ?? MAX_JSON_BODY_BYTES;
  const contentLength = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { ok: false, response: tooLargeResponse() };
  }

  const text = await request.text().catch(() => "");
  if (text.length > maxBytes) {
    return { ok: false, response: tooLargeResponse() };
  }
  if (!text.trim()) {
    return { ok: true, data: {} };
  }

  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: true, data: null };
  }
}

function tooLargeResponse(): NextResponse {
  return NextResponse.json({ error: "Request body is too large" }, { status: 413 });
}
