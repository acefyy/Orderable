import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { qrSession, user } from "@/lib/db/schema";
import { env } from "@/lib/env";
import type { SellerUser } from "@/lib/types";

export const QR_SESSION_COOKIE = "orderable_session";
export const QR_BOOTSTRAP_COOKIE = "orderable_qr_bootstrap";
export const QR_SESSION_MAX_AGE = 60 * 60 * 24 * 30;
export const QR_BOOTSTRAP_MAX_AGE = 60 * 10;

function requireDb() {
  if (!db) throw new Error("DATABASE_URL is not configured.");
  return db;
}

function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function sign(value: string): string {
  return createHmac("sha256", env.QR_AUTH_SECRET ?? "").update(value).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function encodeBootstrap(workspaceId: string, expiresAt: number): string {
  const payload = `${workspaceId}.${expiresAt}.${randomBytes(16).toString("base64url")}`;
  return `${payload}.${sign(payload)}`;
}

function decodeBootstrap(value: string | undefined): { workspaceId: string; expiresAt: number } | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [workspaceId, expiresAtValue, nonce, signature] = parts;
  if (!workspaceId || !expiresAtValue || !nonce || !signature) return null;
  const payload = `${workspaceId}.${expiresAtValue}.${nonce}`;
  if (!safeEqual(signature, sign(payload))) return null;
  const expiresAt = Number(expiresAtValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) return null;
  return { workspaceId, expiresAt };
}

export function createBootstrapToken(workspaceId: string): string {
  return encodeBootstrap(workspaceId, Date.now() + QR_BOOTSTRAP_MAX_AGE * 1000);
}

export function readBootstrapToken(value: string | undefined): { workspaceId: string; expiresAt: number } | null {
  return decodeBootstrap(value);
}

export async function createQrBrowserSession(userId: string, request?: Request): Promise<string> {
  const database = requireDb();
  const rawToken = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + QR_SESSION_MAX_AGE * 1000);
  const requestHeaders = request ? request.headers : await headers();

  await database.insert(qrSession).values({
    id: randomBytes(16).toString("hex"),
    token: hashToken(rawToken),
    userId,
    expiresAt,
    ipAddress: requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: requestHeaders.get("user-agent"),
    createdAt: now,
    updatedAt: now,
  });

  return rawToken;
}

export async function getQrWorkspaceFromToken(rawToken: string | undefined): Promise<SellerUser | null> {
  if (!rawToken) return null;
  const database = requireDb();
  const rows = await database
    .select({
      sessionId: qrSession.id,
      userId: user.id,
      name: user.name,
      expiresAt: qrSession.expiresAt,
    })
    .from(qrSession)
    .innerJoin(user, eq(qrSession.userId, user.id))
    .where(and(eq(qrSession.token, hashToken(rawToken)), gt(qrSession.expiresAt, new Date())))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  await database
    .update(qrSession)
    .set({ updatedAt: new Date() })
    .where(eq(qrSession.id, row.sessionId));

  return { id: row.userId, name: row.name, image: null };
}

export async function getServerQrSession(): Promise<SellerUser | null> {
  const cookieStore = await cookies();
  return getQrWorkspaceFromToken(cookieStore.get(QR_SESSION_COOKIE)?.value);
}

export async function invalidateQrBrowserSession(rawToken: string | undefined): Promise<void> {
  if (!rawToken || !db) return;
  await db.delete(qrSession).where(eq(qrSession.token, hashToken(rawToken)));
}

export function setQrSessionCookie(response: Response, rawToken: string): void {
  if (!("cookies" in response)) return;
  (response as Response & { cookies: { set: (name: string, value: string, options: Record<string, unknown>) => void } }).cookies.set(
    QR_SESSION_COOKIE,
    rawToken,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: QR_SESSION_MAX_AGE,
    },
  );
}

export function clearQrSessionCookie(response: Response): void {
  if (!("cookies" in response)) return;
  (response as Response & { cookies: { set: (name: string, value: string, options: Record<string, unknown>) => void } }).cookies.set(
    QR_SESSION_COOKIE,
    "",
    { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 },
  );
}

export function setQrBootstrapCookie(response: Response, token: string): void {
  if (!("cookies" in response)) return;
  (response as Response & { cookies: { set: (name: string, value: string, options: Record<string, unknown>) => void } }).cookies.set(
    QR_BOOTSTRAP_COOKIE,
    token,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: QR_BOOTSTRAP_MAX_AGE,
    },
  );
}

export function clearQrBootstrapCookie(response: Response): void {
  if (!("cookies" in response)) return;
  (response as Response & { cookies: { set: (name: string, value: string, options: Record<string, unknown>) => void } }).cookies.set(
    QR_BOOTSTRAP_COOKIE,
    "",
    { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 },
  );
}
