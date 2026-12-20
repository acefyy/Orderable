import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { checkDatabaseConnection, checkWorkerConnection, getReadinessReport } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const report = await getReadinessReport(
    {
      databaseConfigured: Boolean(env.DATABASE_URL),
      qrAuthConfigured: Boolean(env.QR_AUTH_SECRET),
      groqConfigured: Boolean(env.GROQ_API_KEY),
      workerSecretConfigured: Boolean(env.WORKER_INTERNAL_SECRET),
      workerUrlConfigured: Boolean(env.WORKER_URL),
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
