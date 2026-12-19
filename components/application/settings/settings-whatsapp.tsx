"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { SettingsCard, SettingsRow } from "./settings-rows";

type WhatsAppStatus = {
  session: { connectionStatus?: string; phoneNumber?: string | null; autoMonitorNewChats?: boolean };
};

export function SettingsWhatsApp() {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/whatsapp/status", { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as WhatsAppStatus & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not load WhatsApp settings.");
      setStatus(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load WhatsApp settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateMonitoring = async (autoMonitorNewChats: boolean) => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/whatsapp/status", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ autoMonitorNewChats }),
      });
      const body = (await response.json().catch(() => ({}))) as WhatsAppStatus & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not save WhatsApp settings.");
      setStatus(body);
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save WhatsApp settings.");
    } finally {
      setSaving(false);
    }
  };

  const connected = status?.session.connectionStatus === "connected";
  return (
    <div className="flex w-full flex-col gap-4">
      <SettingsCard>
        <SettingsRow label="Connection" description={loading ? "Checking connection…" : connected ? `Connected${status?.session.phoneNumber ? ` · ${status.session.phoneNumber}` : ""}` : "Not connected"} />
        <SettingsRow label="Monitor new chats" description="Automatically add new WhatsApp chats to your inbox">
          <Switch
            aria-label="Monitor new chats"
            isSelected={Boolean(status?.session.autoMonitorNewChats)}
            isDisabled={loading || saving || !status}
            onChange={(selected) => void updateMonitoring(selected)}
          />
        </SettingsRow>
      </SettingsCard>
      <p className={error ? "text-body-2-regular text-text-error-primary" : "text-body-2-regular text-text-secondary"} role={error ? "alert" : "status"}>
        {error || (saved ? "WhatsApp settings saved." : "Manage your live WhatsApp connection and chat monitoring.")}
      </p>
      <Button variant="secondary" size="small" onClick={() => void load()} disabled={loading || saving}>
        Refresh status
      </Button>
    </div>
  );
}
