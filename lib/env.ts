import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url().optional(),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  GROQ_EXTRACTION_INSTRUCTIONS: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  WORKER_INTERNAL_SECRET: z.string().min(32).optional(),
  WORKER_URL: z.string().url().default("http://127.0.0.1:4001"),
  WORKER_HOST: z.string().min(1).default("127.0.0.1"),
  WORKER_PORT: z.coerce.number().int().positive().default(4001),
  WEB_INTERNAL_URL: z.string().url().optional(),
  WHATSAPP_AUTH_DIR: z.string().min(1).default(".worker-auth"),
});

export type AppEnv = z.infer<typeof envSchema>;

function readRawEnv(): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.keys(envSchema.shape).map((name) => {
      const value = process.env[name]?.trim();
      return [name, value ? value : undefined];
    }),
  );
}

export const env: AppEnv = envSchema.parse(readRawEnv());

export function getAppBaseUrl(): string {
  return env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000";
}

export function isWebAppConfigured(): boolean {
  return Boolean(env.DATABASE_URL && env.BETTER_AUTH_SECRET);
}
