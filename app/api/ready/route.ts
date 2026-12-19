import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { checkDatabaseConnection, checkWorkerConnection, getReadinessReport } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const report = await getReadinessReport(
    {
      databaseConfigured: Boolean(env.DATABASE_URL),
      authConfigured: Boolean(env.BETTER_AUTH_SECRET),
      groqConfigured: Boolean(env.GROQ_API_KEY),
      workerSecretConfigured: Boolean(env.WORKER_INTERNAL_SECRET),
      workerUrlConfigured: Boolean(env.WORKER_URL),
      emailApiKeyConfigured: Boolean(env.RESEND_API_KEY),
      emailFromConfigured: Boolean(env.EMAIL_FROM),
    },
    {
      checkDatabase: checkDatabaseConnection,
      checkWorker: () => checkWorkerConnection(env.WORKER_URL),
    },
  );

  return NextResponse.json(report, {
    status: report.ok ? 200 : 503,
    headers: { "cache-control": "no-store, max-age=0" },
  });
}
