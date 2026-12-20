"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RiArrowRightLine, RiLinkUnlinkM, RiWhatsappLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { SettingsCard } from "./settings-rows";
import type { WhatsAppSessionInfo } from "@/lib/types";

export function SettingsProfile({ onSaved }: { onSaved?: () => void } = {}) {
  const [session, setSession] = useState<WhatsAppSessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const disconnect = async () => {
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
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-600">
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
          <Link href="/whatsapp" className="inline-flex items-center gap-2 rounded-lg bg-accent-600 px-3 py-2 text-body-2-medium text-white hover:bg-accent-700">
            Manage WhatsApp <RiArrowRightLine className="size-4" aria-hidden />
          </Link>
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
