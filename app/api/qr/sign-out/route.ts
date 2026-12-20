import { NextResponse } from "next/server";
import { invalidateQrBrowserSession, clearQrSessionCookie } from "@/lib/qr-auth";

export async function POST(request: Request) {
  const rawToken = request.headers.get("cookie")?.match(/(?:^|; )orderable_session=([^;]+)/)?.[1];
  await invalidateQrBrowserSession(rawToken);
  const response = NextResponse.json({ ok: true });
  clearQrSessionCookie(response);
  response.cookies.set("orderable_qr_bootstrap", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
