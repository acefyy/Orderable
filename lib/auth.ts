import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { env, getAppBaseUrl } from "@/lib/env";
import { getAccountDeletionGuardError } from "@/lib/account-deletion-guard";
import { isEmailConfigured, sendAccountEmail } from "@/lib/email";
import { disconnectWorkerSession } from "@/lib/whatsapp/worker-client";
import { eq } from "drizzle-orm";
import { whatsappSessions } from "@/lib/db/schema";

const trustedOrigins = Array.from(
  new Set(
    [env.NEXT_PUBLIC_APP_URL, env.BETTER_AUTH_URL, "http://localhost:3000", "http://127.0.0.1:3000"].filter(
      (value): value is string => Boolean(value),
    ),
  ),
);

const baseURL = getAppBaseUrl();
const emailConfigured = isEmailConfigured();

export const auth =
  db && env.BETTER_AUTH_SECRET
    ? betterAuth({
        database: drizzleAdapter(db, { provider: "pg" }),
        secret: env.BETTER_AUTH_SECRET,
        baseURL,
        emailAndPassword: {
          enabled: true,
          minPasswordLength: 8,
          ...(emailConfigured
            ? {
                sendResetPassword: async ({ user, url }) => {
                  await sendAccountEmail({
                    to: user.email,
                    subject: "Reset your Orderable password",
                    text: `Reset your password using this link: ${url}`,
                  });
                },
              }
            : {}),
        },
        ...(emailConfigured
          ? {
              emailVerification: {
                sendOnSignUp: false,
                sendVerificationEmail: async ({ user, url }) => {
                  await sendAccountEmail({
                    to: user.email,
                    subject: "Verify your Orderable email",
                    text: `Verify your email address using this link: ${url}`,
                  });
                },
              },
            }
          : {}),
        hooks: {
          before: createAuthMiddleware(async (context) => {
            const message = getAccountDeletionGuardError(context.path, context.body);
            if (message) {
              throw APIError.from("BAD_REQUEST", {
                code: "ACCOUNT_DELETE_PASSWORD_REQUIRED",
                message,
              });
            }
          }),
        },
        user: {
          deleteUser: {
            enabled: true,
            beforeDelete: async (accountUser) => {
              if (!db) throw new Error("Account deletion is unavailable without the database.");
              const [whatsappSession] = await db
                .select({ userId: whatsappSessions.userId })
                .from(whatsappSessions)
                .where(eq(whatsappSessions.userId, accountUser.id))
                .limit(1);
              if (!whatsappSession) return;
              const cleanup = await disconnectWorkerSession(accountUser.id, { purgePending: true });
              if (!cleanup.ok) {
                throw new Error(`WhatsApp cleanup could not be confirmed. Account deletion was stopped. ${cleanup.error}`);
              }
            },
          },
        },
        session: {
          expiresIn: 60 * 60 * 24 * 30,
          updateAge: 60 * 60 * 24,
        },
        trustedOrigins,
        plugins: [nextCookies()],
      })
    : null;
