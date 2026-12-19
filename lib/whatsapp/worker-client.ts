import { env } from "@/lib/env";
import { isConfirmedDisconnect } from "@/lib/whatsapp/disconnect";
import type { WhatsAppConnectionStatus } from "@/lib/types";

export type WorkerSessionSnapshot = {
  reachable: boolean;
  userId: string;
  status: WhatsAppConnectionStatus;
  qrCode: string | null;
  pairingCode: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
};

async function callWorker<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: Record<string, unknown>; timeoutMs?: number } = {},
): Promise<{ ok: true; data: T } | { ok: false; reachable: boolean; error: string }> {
  const secret = env.WORKER_INTERNAL_SECRET;
  if (!secret) {
    return {
      ok: false,
      reachable: false,
      error: "WORKER_INTERNAL_SECRET is not configured in the web environment.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000);

  try {
    const response = await fetch(`${env.WORKER_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        authorization: `Bearer ${secret}`,
        ...(options.body ? { "content-type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) {
      return {
        ok: false,
        reachable: true,
        error: payload.error ?? `Worker responded with HTTP ${response.status}`,
      };
    }

    return { ok: true, data: payload };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "WhatsApp worker request timed out."
        : "WhatsApp worker is not reachable. Check that the PM2 worker process is running on WORKER_URL.";
    return { ok: false, reachable: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getWorkerSessionStatus(userId: string): Promise<WorkerSessionSnapshot | null> {
  const result = await callWorker<Omit<WorkerSessionSnapshot, "reachable">>(
    `/sessions/${encodeURIComponent(userId)}/status`,
  );
  if (!result.ok) return null;
  return { ...result.data, reachable: true };
}

export async function startWorkerConnection(
  userId: string,
  options: { phoneNumber?: string } = {},
): Promise<{ ok: true; session: WorkerSessionSnapshot } | { ok: false; reachable: boolean; error: string }> {
  const result = await callWorker<Omit<WorkerSessionSnapshot, "reachable">>(
    `/sessions/${encodeURIComponent(userId)}/connect`,
    {
      method: "POST",
      body: options.phoneNumber ? { phoneNumber: options.phoneNumber } : {},
      timeoutMs: 15_000,
    },
  );
  if (!result.ok) return result;
  return { ok: true, session: { ...result.data, reachable: true } };
}

export async function disconnectWorkerSession(
  userId: string,
  options: { purgePending?: boolean } = {},
): Promise<{ ok: true } | { ok: false; reachable: boolean; error: string }> {
  const result = await callWorker<unknown>(
    `/sessions/${encodeURIComponent(userId)}/disconnect`,
    { method: "POST", body: { purgePending: options.purgePending === true }, timeoutMs: 70_000 },
  );
  if (!result.ok) return result;
  if (!isConfirmedDisconnect(result.data, userId, options.purgePending)) {
    return { ok: false, reachable: true, error: "Worker did not confirm the requested WhatsApp cleanup." };
  }
  return { ok: true };
}
