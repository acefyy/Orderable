"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  RiCheckLine,
  RiFileCopyLine,
  RiLinkUnlinkM,
  RiQrCodeLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { SettingsCard, SettingsRow } from "./settings-rows";
import { useSettingsModal } from "./settings-modal-context";
import { WhatsAppStatusChip } from "@/components/orderable/order-status-chip";
import type { WhatsAppSessionInfo } from "@/lib/types";

const DEMO_WHATSAPP_SESSION: WhatsAppSessionInfo = {
  id: "demo-wa",
  phoneNumber: "+92 300 000 0000",
  displayName: "Sample Boutique",
  connectionStatus: "connected",
  qrCode: null,
  pairingCode: null,
  autoMonitorNewChats: true,
  lastConnectedAt: "2026-12-18T10:00:00.000Z",
  lastError: null,
  monitoredChatsCount: 12,
  totalChatsCount: 15,
};

export function SettingsWhatsApp() {
  const [session, setSession] = useState<WhatsAppSessionInfo | null>(null);
  const [workerReachable, setWorkerReachable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const { showSaved } = useSettingsModal();
  const pathname = usePathname();
  const isDemo = pathname?.startsWith("/demo") ?? false;

  const load = useCallback(async (silent = false) => {
    if (isDemo) {
      setSession(DEMO_WHATSAPP_SESSION);
      setWorkerReachable(true);
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const response = await fetch("/api/whatsapp/status", { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        error?: string;
      };
      if (!response.ok || !body.session) throw new Error(body.error || "Could not load WhatsApp settings.");
      setSession(body.session);
      setWorkerReachable(Boolean(body.workerReachable));
    } catch (cause) {
      if (!silent) setError(cause instanceof Error ? cause.message : "Could not load WhatsApp settings.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (isDemo || !session || session.connectionStatus === "connected") return;
    const timer = window.setInterval(() => void load(true), 2_500);
    return () => window.clearInterval(timer);
  }, [isDemo, load, session]);

  const startConnection = async () => {
    if (isDemo) return;
    setConnecting(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/whatsapp/connect", { method: "POST" });
      const body = (await response.json().catch(() => ({}))) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        error?: string;
      };
      if (!response.ok || !body.session) throw new Error(body.error || "Could not start WhatsApp pairing.");
      setSession(body.session);
      setWorkerReachable(Boolean(body.workerReachable));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start WhatsApp pairing.");
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    if (isDemo) {
      setError("Demo workspace connections cannot be disconnected.");
      return;
    }
    setConnecting(true);
    setError("");
    try {
      const response = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      const body = (await response.json().catch(() => ({}))) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        error?: string;
      };
      if (!response.ok || !body.session) throw new Error(body.error || "Could not disconnect WhatsApp.");
      setSession(body.session);
      setWorkerReachable(Boolean(body.workerReachable));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not disconnect WhatsApp.");
    } finally {
      setConnecting(false);
    }
  };

  const updateMonitoring = async (autoMonitorNewChats: boolean) => {
    if (isDemo) {
      setSession((prev) => (prev ? { ...prev, autoMonitorNewChats } : prev));
      setSaved(true);
      showSaved();
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/whatsapp/status", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ autoMonitorNewChats }),
      });
      const body = (await response.json().catch(() => ({}))) as { session?: WhatsAppSessionInfo; error?: string };
      if (!response.ok || !body.session) throw new Error(body.error || "Could not save WhatsApp settings.");
      setSession(body.session);
      setSaved(true);
      showSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save WhatsApp settings.");
    } finally {
      setSaving(false);
    }
  };

  const copyPairingCode = async () => {
    if (!session?.pairingCode) return;
    try {
      await navigator.clipboard.writeText(session.pairingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy pairing code.");
    }
  };

  const connected = session?.connectionStatus === "connected";

  return (
    <div className="flex w-full flex-col gap-6">
      <SettingsCard className="gap-4 p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-status-blue-background text-status-blue-text">
            <RiWhatsappLine className="size-5" aria-hidden />
          </span>
          <div>
            <h3 className="text-headline-medium text-text-primary">WhatsApp connection</h3>
            <p className="text-body-2-regular text-text-secondary">Scan the QR code to link the WhatsApp account that receives customer orders.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2lg bg-background-secondary-default p-3">
          <div>
            <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">Status</p>
            <p className="mt-1 text-body-medium text-text-primary">
              {loading ? "Checking connection…" : connected ? `${session?.displayName || "Connected"}${session?.phoneNumber ? ` · ${session.phoneNumber}` : ""}` : "Not connected"}
            </p>
          </div>
          {session && <WhatsAppStatusChip status={session.connectionStatus} workerReachable={workerReachable} />}
        </div>

        {!connected && session?.qrCode && (
          <div className="flex flex-col items-center gap-3 rounded-2lg border border-border-button-default bg-background-secondary-default p-4 text-center">
            <div className="rounded-2xl bg-foreground-full p-2 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={session.qrCode} alt="WhatsApp pairing QR code" className="size-48 rounded-lg" />
            </div>
            <p className="text-body-2-regular text-text-secondary">WhatsApp → Linked devices → Link a device.</p>
          </div>
        )}

        {!connected && session?.pairingCode && (
          <div className="flex items-center justify-between gap-3 rounded-2lg border border-border-button-default p-3">
            <div>
              <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">Pairing code</p>
              <p className="mt-1 font-mono text-title-2-medium tracking-widest text-text-primary">{session.pairingCode}</p>
            </div>
            <Button variant="secondary" size="small" leadingIcon={copied ? RiCheckLine : RiFileCopyLine} onClick={() => void copyPairingCode()}>
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {connected ? (
            <Button variant="secondary" size="small" leadingIcon={RiLinkUnlinkM} onClick={() => void disconnect()} disabled={connecting}>
              {connecting ? "Disconnecting…" : "Disconnect WhatsApp"}
            </Button>
          ) : (
            <Button size="small" leadingIcon={connecting ? RiRefreshLine : RiQrCodeLine} onClick={() => void startConnection()} disabled={connecting || loading}>
              {connecting ? "Preparing QR…" : session?.qrCode ? "Refresh QR" : "Generate QR"}
            </Button>
          )}
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={() => void load()} disabled={loading || connecting}>
            Refresh status
          </Button>
        </div>
      </SettingsCard>

      <SettingsCard>
        <SettingsRow label="Monitor new chats" description="Automatically add new 1-to-1 WhatsApp chats to your order inbox.">
          <Switch
            aria-label="Monitor new chats"
            isSelected={Boolean(session?.autoMonitorNewChats)}
            isDisabled={loading || saving || !session}
            onChange={(selected) => void updateMonitoring(selected)}
          />
        </SettingsRow>
      </SettingsCard>

      <div className="flex items-start gap-2 rounded-xl bg-background-secondary-default p-3">
        <RiShieldCheckLine className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
        <p className="text-caption-1-regular text-text-secondary">Orderable listens only to 1-to-1 chats and never sends replies automatically.</p>
      </div>
      {(error || saved) && <p className={error ? "text-body-2-regular text-text-error-primary" : "text-body-2-regular text-text-secondary"} role={error ? "alert" : "status"}>{error || "WhatsApp settings saved."}</p>}
    </div>
  );
}
