import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { env, getAppBaseUrl } from "@/lib/env";

const trustedOrigins = Array.from(
  new Set(
    [env.NEXT_PUBLIC_APP_URL, env.BETTER_AUTH_URL, "http://localhost:3000", "http://127.0.0.1:3000"].filter(
      (value): value is string => Boolean(value),
    ),
  ),
);

export const auth =
  db && env.BETTER_AUTH_SECRET
    ? betterAuth({
        database: drizzleAdapter(db, { provider: "pg" }),
        secret: env.BETTER_AUTH_SECRET,
        baseURL: getAppBaseUrl(),
        emailAndPassword: {
          enabled: true,
          minPasswordLength: 8,
        },
        session: {
          expiresIn: 60 * 60 * 24 * 30,
          updateAge: 60 * 60 * 24,
        },
        trustedOrigins,
        plugins: [nextCookies()],
      })
    : null;
