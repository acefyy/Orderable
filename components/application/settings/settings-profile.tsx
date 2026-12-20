"use client";

import { useCallback, useEffect, useState } from "react";
import { RiLinkUnlinkM, RiWhatsappLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { SettingsCard } from "./settings-rows";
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

export function SettingsProfile({ onSaved }: { onSaved?: () => void } = {}) {
  const [session, setSession] = useState<WhatsAppSessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isDemo = typeof window !== "undefined" && window.location.pathname.startsWith("/demo");

  const load = useCallback(async () => {
    if (isDemo) {
      setSession(DEMO_WHATSAPP_SESSION);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/whatsapp/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load the WhatsApp connection.");
      const data = (await response.json()) as { session: WhatsAppSessionInfo };
      setSession(data.session);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the WhatsApp connection.");
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    void load();
  }, [load]);

  const disconnect = async () => {
    if (isDemo) {
      setMessage("Demo workspace connections cannot be disconnected.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      if (!response.ok) throw new Error("WhatsApp could not be disconnected.");
      setMessage("WhatsApp disconnected. Reconnect it whenever you are ready.");
      await load();
      onSaved?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "WhatsApp could not be disconnected.");
    } finally {
      setBusy(false);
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
            <h3 className="text-headline-medium text-text-primary">WhatsApp workspace</h3>
            <p className="text-body-2-regular text-text-secondary">
              Your WhatsApp connection is the key to this workspace. There is no email or password to manage.
            </p>
          </div>
        </div>
        <div className="rounded-2lg bg-background-secondary-default p-4">
          <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">Connected number</p>
          <p className="mt-1 text-body-medium text-text-primary" dir="ltr">
            {loading ? "Loading…" : session?.phoneNumber ?? "Not connected"}
          </p>
          {session?.displayName && <p className="mt-1 text-body-2-regular text-text-secondary">{session.displayName}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="small" leadingIcon={RiLinkUnlinkM} onClick={() => void disconnect()} disabled={busy || loading || !connected}>
            {busy ? "Disconnecting…" : "Disconnect WhatsApp"}
          </Button>
        </div>
      </SettingsCard>

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={error ? "text-body-2-regular text-text-error-primary" : "text-body-2-regular text-text-secondary"}>
          {error || message}
        </p>
      )}
    </div>
  );
}
