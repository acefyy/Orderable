import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url().optional(),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_EXTRACTION_INSTRUCTIONS: z.string().optional(),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  WORKER_INTERNAL_SECRET: z.string().min(32).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
});

export const env = envSchema.parse(
  Object.fromEntries(Object.keys(envSchema.shape).map((name) => [name, process.env[name] || undefined])),
);
