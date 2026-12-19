import { db } from "@/lib/db";

export const READINESS_TIMEOUT_MS = 3_000;

type ProbeStatus = "ok" | "missing" | "unreachable";

type ReadinessConfig = {
  databaseConfigured: boolean;
  authConfigured: boolean;
  groqConfigured: boolean;
  workerSecretConfigured: boolean;
  workerUrlConfigured: boolean;
  emailApiKeyConfigured: boolean;
  emailFromConfigured: boolean;
};

type ReadinessDependencies = {
  checkDatabase: () => Promise<boolean>;
  checkWorker: () => Promise<boolean>;
};

export type ReadinessReport = {
  ok: boolean;
  status: "ready" | "not_ready";
  service: "web";
  checks: {
    database: { configured: boolean; status: ProbeStatus };
    auth: { configured: boolean; status: "ok" | "missing" };
    groq: { configured: boolean; status: "ok" | "missing" };
    workerSecret: { configured: boolean; status: "ok" | "missing" };
    worker: { configured: boolean; status: ProbeStatus };
    email: { status: "configured" | "not_configured" | "incomplete" };
  };
};

async function withinTimeout<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
  return operation(AbortSignal.timeout(READINESS_TIMEOUT_MS));
}

export async function checkDatabaseConnection(): Promise<boolean> {
  const database = db;
  if (!database) return false;
  try {
    await withinTimeout((signal) =>
      database.$client.query("SELECT 1", [], { fetchOptions: { signal } }),
    );
    return true;
  } catch {
    return false;
  }
}

export async function checkWorkerConnection(workerUrl: string): Promise<boolean> {
  try {
    const response = await withinTimeout((signal) =>
      fetch(new URL("/health", workerUrl), {
        method: "GET",
        cache: "no-store",
        signal,
      }),
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function getReadinessReport(
  config: ReadinessConfig,
  dependencies: ReadinessDependencies,
): Promise<ReadinessReport> {
  const [databaseReachable, workerReachable] = await Promise.all([
    config.databaseConfigured ? dependencies.checkDatabase().catch(() => false) : false,
    config.workerUrlConfigured && config.workerSecretConfigured
      ? dependencies.checkWorker().catch(() => false)
      : false,
  ]);

  const emailStatus = config.emailApiKeyConfigured && config.emailFromConfigured
    ? "configured"
    : config.emailApiKeyConfigured || config.emailFromConfigured
      ? "incomplete"
      : "not_configured";
  const checks = {
    database: {
      configured: config.databaseConfigured,
      status: !config.databaseConfigured ? "missing" : databaseReachable ? "ok" : "unreachable",
    },
    auth: { configured: config.authConfigured, status: config.authConfigured ? "ok" : "missing" },
    groq: { configured: config.groqConfigured, status: config.groqConfigured ? "ok" : "missing" },
    workerSecret: {
      configured: config.workerSecretConfigured,
      status: config.workerSecretConfigured ? "ok" : "missing",
    },
    worker: {
      configured: config.workerUrlConfigured && config.workerSecretConfigured,
      status:
        !config.workerUrlConfigured || !config.workerSecretConfigured
          ? "missing"
          : workerReachable
            ? "ok"
            : "unreachable",
    },
    email: { status: emailStatus },
  } satisfies ReadinessReport["checks"];
  const ok =
    checks.database.status === "ok" &&
    checks.auth.status === "ok" &&
    checks.groq.status === "ok" &&
    checks.workerSecret.status === "ok" &&
    checks.worker.status === "ok";

  return { ok, status: ok ? "ready" : "not_ready", service: "web", checks };
}
