import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const unavailable = () =>
  NextResponse.json(
    { error: "Authentication requires DATABASE_URL and BETTER_AUTH_SECRET." },
    { status: 503 },
  );

export const GET = auth ? toNextJsHandler(auth).GET : unavailable;
export const POST = auth ? toNextJsHandler(auth).POST : unavailable;
