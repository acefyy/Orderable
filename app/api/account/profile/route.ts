import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { requireApiSession } from "@/lib/session";
import { handleRouteError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";

function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

const profileSchema = z.object({ name: z.string().trim().min(1).max(100) });

export async function GET() {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;
  if (!auth) return NextResponse.json({ error: "Authentication is unavailable." }, { status: 503 });

  try {
    const current = await auth.api.getSession({ headers: await headers() });
    if (!current) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    return NextResponse.json({
      user: {
        name: current.user.name,
        email: current.user.email,
        emailVerified: current.user.emailVerified,
      },
    });
  } catch (error) {
    return handleRouteError("Failed to load account profile", error);
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;
  if (!auth) return NextResponse.json({ error: "Authentication is unavailable." }, { status: 503 });

  const body = await readJsonBody(request, { maxBytes: 4096 });
  if (!body.ok) return body.response;
  const parsed = profileSchema.safeParse(body.data);
  if (!parsed.success) return NextResponse.json({ error: "Enter a name between 1 and 100 characters." }, { status: 400 });

  try {
    await auth.api.updateUser({
      headers: await headers(),
      body: { name: parsed.data.name },
    });
    const updated = await auth.api.getSession({ headers: await headers() });
    if (!updated) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    return NextResponse.json({ user: { name: updated.user.name, email: updated.user.email, emailVerified: updated.user.emailVerified } });
  } catch (error) {
    return handleRouteError("Failed to update account profile", error);
  }
}
