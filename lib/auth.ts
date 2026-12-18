import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const appUrl = env.NEXT_PUBLIC_APP_URL ?? env.BETTER_AUTH_URL;

export const auth = db
  ? betterAuth({
      database: drizzleAdapter(db, { provider: "pg" }),
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL,
      emailAndPassword: { enabled: true },
      session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
      trustedOrigins: appUrl ? [appUrl] : [],
    })
  : null;
