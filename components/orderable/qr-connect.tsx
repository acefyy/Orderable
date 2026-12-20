"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RiErrorWarningLine, RiQrCodeLine, RiRefreshLine, RiShieldCheckLine, RiWhatsappLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { StatusDot } from "@/components/base/badges/status-dot";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { WhatsAppStatusChip } from "@/components/orderable/order-status-chip";
import type { WhatsAppSessionInfo } from "@/lib/types";

const EMPTY_SESSION: WhatsAppSessionInfo = {
  id: "pending",
  connectionStatus: "disconnected",
  phoneNumber: null,
  displayName: null,
  qrCode: null,
  pairingCode: null,
  lastError: null,
  autoMonitorNewChats: true,
  lastConnectedAt: null,
  monitoredChatsCount: 0,
  totalChatsCount: 0,
};

type QrConnectProps = {
  embedded?: boolean;
};

export function QrConnect({ embedded = false }: QrConnectProps) {
  const router = useRouter();
  const [session, setSession] = useState<WhatsAppSessionInfo>(EMPTY_SESSION);
  const [workerReachable, setWorkerReachable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const readStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/qr/status", { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        authenticated?: boolean;
        error?: string;
      };
      if (!response.ok) {
        setError(body.error ?? "The QR connection expired. Start again.");
        return false;
      }
      if (body.session) setSession(body.session);
      if (typeof body.workerReachable === "boolean") setWorkerReachable(body.workerReachable);
      if (body.authenticated) {
        router.replace("/");
        router.refresh();
        return true;
      }
      return false;
    } catch {
      setError("Could not reach Orderable. Check the server and try again.");
      return false;
    }
  }, [router]);

  const start = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/qr/bootstrap", {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      const body = (await response.json().catch(() => ({}))) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        authenticated?: boolean;
        error?: string;
      };
      if (body.session) setSession(body.session);
      if (typeof body.workerReachable === "boolean") setWorkerReachable(body.workerReachable);
      if (!response.ok) {
        setError(body.error ?? "Could not start the QR connection.");
        return;
      }
      if (body.authenticated) {
        router.replace("/");
        router.refresh();
      }
    } catch {
      setError("Could not reach Orderable. Check the server and try again.");
    } finally {
      setBusy(false);
    }
  }, [router]);

  useEffect(() => {
    void start();
  }, [start]);

  useEffect(() => {
    const fast = session.connectionStatus === "connecting" || session.connectionStatus === "qr_ready";
    const interval = window.setInterval(() => void readStatus(), fast ? 2_500 : 10_000);
    return () => window.clearInterval(interval);
  }, [readStatus, session.connectionStatus]);

  const connected = session.connectionStatus === "connected";
  const checkingConnection = workerReachable === null || (busy && !workerReachable);
  const statusDotColor = connected
    ? "green"
    : checkingConnection || (workerReachable && (session.connectionStatus === "qr_ready" || session.connectionStatus === "connecting"))
      ? "indigo"
      : "yellow";
  const statusText = connected
    ? "WhatsApp connected. Opening workspace"
    : checkingConnection
      ? "Connecting to WhatsApp…"
      : !workerReachable
        ? "WhatsApp is not ready yet"
        : session.qrCode
          ? "Ready to scan"
          : "Preparing QR code";

  if (embedded) {
    return (
      <section
        aria-label="Link WhatsApp"
        className="w-full rounded-2xl border border-border-button-default bg-background-secondary-default p-5 sm:p-7"
      >
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-stretch sm:gap-8">
          <div
            className={
              session.qrCode
                ? "flex size-44 shrink-0 items-center justify-center rounded-xl border border-border-button-default bg-white p-3 shadow-2xs sm:size-48"
                : "flex size-44 shrink-0 items-center justify-center rounded-xl border border-border-button-default bg-background-primary-default p-3 shadow-2xs sm:size-48"
            }
          >
            {session.qrCode ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={session.qrCode} alt="WhatsApp pairing QR code" className="size-full rounded-md" />
            ) : (
              <div className="flex flex-col items-center gap-2.5 px-4 text-center">
                {checkingConnection || workerReachable ? (
                  <RiQrCodeLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
                ) : (
                  <RiErrorWarningLine className="size-8 text-status-orange-text" aria-hidden />
                )}
                <span className="text-caption-1-medium text-text-secondary">
                  {checkingConnection || workerReachable ? "Preparing QR…" : "Not ready yet"}
                </span>
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between text-left">
            <div>
              <div className="flex items-center gap-2">
                <StatusDot color={statusDotColor} />
                <span className="text-body-medium text-text-primary">{statusText}</span>
              </div>

              <ol className="mt-4 space-y-2 text-body-2-regular text-text-secondary">
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono text-caption-1-medium tabular-nums text-text-tertiary">01</span>
                  <span>Open WhatsApp on your phone</span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono text-caption-1-medium tabular-nums text-text-tertiary">02</span>
                  <span>
                    Go to <span className="font-medium text-text-primary">Linked devices</span> and tap{" "}
                    <span className="font-medium text-text-primary">Link a device</span>
                  </span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono text-caption-1-medium tabular-nums text-text-tertiary">03</span>
                  <span>Point your camera at the QR code to open your inbox</span>
                </li>
              </ol>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-separator-border pt-4">
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiRefreshLine}
                disabled={busy}
                onClick={() => void start()}
              >
                {busy ? "Refreshing…" : "Refresh QR"}
              </Button>
              {!checkingConnection && workerReachable === false && (
                <span className="text-caption-1-regular text-text-tertiary">
                  WhatsApp could not be reached. Please try refreshing in a moment.
                </span>
              )}
              {error && (
                <p className="w-full text-caption-1-regular text-text-error-primary" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const panel = (
    <section className="rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex size-11 items-center justify-center rounded-2lg bg-status-blue-background text-status-blue-text">
          <RiWhatsappLine className="size-6" aria-hidden />
        </div>
        <WhatsAppStatusChip
          status={session.connectionStatus}
          workerReachable={checkingConnection ? true : Boolean(workerReachable)}
        />
      </div>
      <h2 className="mt-6 text-title-1-medium text-text-primary">
        {connected ? "WhatsApp connected" : "Connect WhatsApp"}
      </h2>
      <p className="mt-1 text-body-2-regular text-text-secondary">
        {connected
          ? "Opening your workspace…"
          : checkingConnection
            ? "Checking WhatsApp connection…"
            : workerReachable
              ? "Scan the QR code below to continue."
              : "WhatsApp is not ready right now. Try refreshing in a moment."}
      </p>

      {session.qrCode ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-5 text-center">
          <div className="rounded-2xl bg-white p-3 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={session.qrCode} alt="WhatsApp pairing QR code" className="size-56 rounded-lg" />
          </div>
          <p className="text-body-2-regular text-text-secondary">Open WhatsApp → Linked devices → Link a device.</p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl bg-background-secondary-default px-4 py-12 text-center">
          {checkingConnection || workerReachable ? <RiQrCodeLine className="size-8 text-foreground-icon-secondary" aria-hidden /> : <RiErrorWarningLine className="size-8 text-status-orange-text" aria-hidden />}
          <p className="text-body-medium text-text-primary">
            {checkingConnection || workerReachable ? "Preparing your QR code…" : "WhatsApp is not ready yet"}
          </p>
        </div>
      )}

      {error && <p className="mt-4 rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary" role="alert">{error}</p>}
      <Button className="mt-5 w-full" variant="secondary" leadingIcon={RiRefreshLine} disabled={busy} onClick={() => void start()}>
        {busy ? "Preparing QR code…" : "Refresh QR code"}
      </Button>
    </section>
  );

  return (
    <main className="min-h-dvh bg-background-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-5xl flex-col">
        <BrandLockup className="px-0" />
        <div className="grid flex-1 items-center gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:gap-16">
          <section>
            <p className="text-caption-1-medium uppercase tracking-wide text-status-blue-text">QR access</p>
            <h1 className="mt-4 max-w-xl text-display-2-medium text-text-primary">Scan WhatsApp to open Orderable.</h1>
            <p className="mt-4 max-w-xl text-body-large-regular text-text-secondary">
              There is no email or password. Link the WhatsApp account your customers use and this browser will open its workspace automatically.
            </p>
            <div className="mt-8 flex items-start gap-3 rounded-2xl bg-background-secondary-default p-4">
              <RiShieldCheckLine className="mt-0.5 size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
              <p className="text-body-2-regular text-text-secondary">
                On your phone, open WhatsApp → <strong>Linked devices</strong> → <strong>Link a device</strong>, then scan the code.
              </p>
            </div>
          </section>
          {panel}
        </div>
      </div>
    </main>
  );
}
