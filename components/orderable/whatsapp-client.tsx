"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  RiArrowRightLine,
  RiChat3Line,
  RiCheckLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiLinkUnlinkM,
  RiQrCodeLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiSmartphoneLine,
  RiSparklingLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { AlertDialog } from "@/components/base/modal/modal";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Switch } from "@/components/base/switch/switch";
import { SwitchCard } from "@/components/base/switch/switch-card";
import { Tab, TabList, TabPanel, Tabs } from "@/components/base/tabs/tabs";
import { Textarea } from "@/components/base/textarea/textarea";
import { WhatsAppStatusChip } from "@/components/orderable/order-status-chip";
import { WhatsAppRecovery } from "@/components/orderable/whatsapp-recovery";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import { toast } from "@/components/base/toast/toast";
import type { AiExtraction } from "@/lib/ai/schema";
import type { MonitoredChatInfo, WhatsAppSessionInfo } from "@/lib/types";
import { cx } from "@/utils/cx";

const SAMPLES = [
  {
    key: "complete",
    label: "Complete order",
    customerName: "Ayesha Khan",
    customerPhone: "+92 300 4512890",
    message: "Assalam o alaikum, 2 black suits chahiye medium size mein. Okara Cantt delivery, COD.",
  },
  {
    key: "missing-address",
    label: "Missing address",
    customerName: "Hira Boutique",
    customerPhone: "+92 321 7789012",
    message: "bhai 3 cotton shirts bhej do large size, payment COD.",
  },
  {
    key: "inquiry",
    label: "Product inquiry",
    customerName: "Mariam Aslam",
    customerPhone: "+92 333 9011223",
    message: "Price kya hai black lawn suit ki aur delivery kitne din mein hoti hai?",
  },
  {
    key: "modification",
    label: "Order modification",
    customerName: "Sana Malik",
    customerPhone: "+92 301 5567890",
    message: "Actually 1 medium aur 1 large kar dein, payment EasyPaisa kar dungi. Address Model Town Lahore.",
  },
  {
    key: "cancellation",
    label: "Cancellation request",
    customerName: "Bilal Ahmed",
    customerPhone: "+92 345 1122334",
    message: "Jo kal order diya tha woh cancel kar dein please.",
  },
] as const;

function formatRelativeTime(value: string | null): string {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function WhatsappClient({
  initialSession,
  initialChats,
  initialWorkerReachable,
  groqConfigured,
}: {
  initialSession: WhatsAppSessionInfo;
  initialChats: MonitoredChatInfo[];
  initialWorkerReachable: boolean;
  groqConfigured: boolean;
}) {
  const [session, setSession] = useState<WhatsAppSessionInfo>(initialSession);
  const [chats, setChats] = useState<MonitoredChatInfo[]>(initialChats);
  const [workerReachable, setWorkerReachable] = useState<boolean>(initialWorkerReachable);

  // Connection UI state
  const [linkMethod, setLinkMethod] = useState<"qr" | "phone">("qr");
  const [pairingPhone, setPairingPhone] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(initialSession.lastError);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Monitored chats state
  const [chatQuery, setChatQuery] = useState("");
  const [savingAutoMonitor, setSavingAutoMonitor] = useState(false);
  const [updatingChatId, setUpdatingChatId] = useState<string | null>(null);

  // Live Groq AI tester state
  const [selectedSample, setSelectedSample] = useState<string>(SAMPLES[0].key);
  const [testCustomerName, setTestCustomerName] = useState<string>(SAMPLES[0].customerName);
  const [testCustomerPhone, setTestCustomerPhone] = useState<string>(SAMPLES[0].customerPhone);
  const [message, setMessage] = useState<string>(SAMPLES[0].message);
  const [saveToInbox, setSaveToInbox] = useState(false);
  const [output, setOutput] = useState<AiExtraction | null>(null);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  const pollStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/whatsapp/status", { cache: "no-store" });
      if (!response.ok) return;
      const body = (await response.json()) as {
        session: WhatsAppSessionInfo;
        chats: MonitoredChatInfo[];
        workerReachable: boolean;
      };
      setSession(body.session);
      setChats(body.chats);
      setWorkerReachable(body.workerReachable);
      if (body.session.lastError) setConnectionError(body.session.lastError);
      else if (body.session.connectionStatus === "connected") setConnectionError(null);
    } catch {
      // Keep current view if temporary network blip occurs.
    }
  }, []);

  // Poll fast (2.5s) during connecting/QR pairing; slower (15s) otherwise.
  // Refresh once on mount so server-rendered state reconciles with the worker immediately.
  useEffect(() => {
    void pollStatus();
    const fast =
      session.connectionStatus === "connecting" ||
      session.connectionStatus === "qr_ready" ||
      session.connectionStatus === "reconnecting";
    const intervalMs = fast ? 2_500 : 15_000;
    const timer = window.setInterval(() => {
      void pollStatus();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [pollStatus, session.connectionStatus]);

  const startConnection = async () => {
    setConnecting(true);
    setConnectionError(null);
    try {
      const response = await fetch("/api/whatsapp/connect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(linkMethod === "phone" ? { phoneNumber: pairingPhone.trim() } : {}),
      });
      const body = (await response.json()) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        error?: string;
      };
      if (typeof body.workerReachable === "boolean") {
        setWorkerReachable(body.workerReachable);
      }
      if (!response.ok || !body.session) {
        setConnectionError(body.error ?? "Unable to start WhatsApp connection.");
        return;
      }
      setSession(body.session);
      // Poll shortly after so freshly generated QR / pairing code renders immediately
      window.setTimeout(() => void pollStatus(), 1_200);
    } catch {
      setConnectionError("Could not reach Orderable server. Please try again.");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnectError(null);
    try {
      const response = await fetch("/api/whatsapp/disconnect", { method: "POST" });
      const body = (await response.json()) as {
        session?: WhatsAppSessionInfo;
        workerReachable?: boolean;
        error?: string;
      };
      if (typeof body.workerReachable === "boolean") setWorkerReachable(body.workerReachable);
      if (!response.ok || !body.session || body.session.connectionStatus !== "disconnected") {
        throw new Error(body.error ?? "The worker has not confirmed disconnection. Please retry.");
      }
      setSession(body.session);
      setConnectionError(null);
      toast.success("WhatsApp disconnected");
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Disconnect could not be confirmed. Please retry.";
      setDisconnectError(message);
      setConnectionError(message);
      throw failure;
    }
  };

  const toggleAutoMonitor = async (enabled: boolean) => {
    setSavingAutoMonitor(true);
    try {
      const response = await fetch("/api/whatsapp/status", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ autoMonitorNewChats: enabled }),
      });
      if (!response.ok) throw new Error("The monitoring preference could not be saved.");
      const body = (await response.json()) as { session: WhatsAppSessionInfo };
      setSession(body.session);
    } catch {
      toast.error("Monitoring preference was not saved. Please try again.");
    } finally {
      setSavingAutoMonitor(false);
    }
  };

  const toggleChatMonitoring = async (chat: MonitoredChatInfo, nextValue: boolean) => {
    setUpdatingChatId(chat.id);
    setChats((current) =>
      current.map((item) => (item.id === chat.id ? { ...item, isMonitored: nextValue } : item)),
    );
    try {
      const response = await fetch(`/api/whatsapp/chats/${encodeURIComponent(chat.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isMonitored: nextValue }),
      });
      if (!response.ok) throw new Error("Chat monitoring could not be updated.");
      void pollStatus();
    } catch {
      setChats((current) =>
        current.map((item) => item.id === chat.id ? { ...item, isMonitored: chat.isMonitored } : item),
      );
      toast.error("Chat monitoring was not changed. Please try again.");
    } finally {
      setUpdatingChatId(null);
    }
  };

  const runLiveExtraction = async () => {
    setProcessing(true);
    setSimError(null);
    setSavedOrderId(null);
    setOutput(null);
    try {
      const response = await fetch("/api/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          customerName: testCustomerName,
          customerPhone: testCustomerPhone,
          saveToInbox,
        }),
      });
      const body = (await response.json()) as {
        output?: AiExtraction;
        orderId?: string | null;
        error?: string;
      };
      if (!response.ok || !body.output) {
        setSimError(body.error ?? "Unable to extract order details with Groq AI.");
      } else {
        setOutput(body.output);
        setSavedOrderId(body.orderId ?? null);
      }
    } catch {
      setSimError("Network error while calling Groq extraction API.");
    } finally {
      setProcessing(false);
    }
  };

  const copyText = async (value: string | null, kind: "code" | "reply") => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      toast.error("Clipboard access failed. Please select and copy the text manually.");
      return;
    }
    if (kind === "code") {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } else {
      setCopiedReply(true);
      window.setTimeout(() => setCopiedReply(false), 1800);
    }
  };

  const filteredChats = useMemo(() => {
    const q = chatQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((chat) =>
      `${chat.contactName ?? ""} ${chat.phoneNumber ?? ""} ${chat.lastMessage ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [chats, chatQuery]);

  const isConnected = session.connectionStatus === "connected";
  const isWaitingForPair =
    session.connectionStatus === "qr_ready" || session.connectionStatus === "connecting";

  return (
    <div className="flex flex-col gap-6 pb-8">
      <PageBreadcrumb current="WhatsApp" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">WhatsApp</h1>
          <p className="mt-1 max-w-2xl text-body-regular text-text-secondary">
            Link your business WhatsApp, manage monitored chats, and test AI extraction.
          </p>
        </div>
        <Button variant="secondary" leadingIcon={RiRefreshLine} onClick={() => void pollStatus()}>
          Check status
        </Button>
      </header>

      {!workerReachable && (
        <div className="flex items-start gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
          <RiErrorWarningLine className="mt-0.5 size-5 shrink-0 text-status-orange-text" aria-hidden />
          <div className="min-w-0">
            <p className="text-body-medium text-text-primary">WhatsApp worker is unavailable</p>
            <p className="mt-1 text-body-2-regular text-text-secondary">
              Start the Baileys worker with{" "}
              <code className="rounded-md bg-background-primary-default px-1.5 py-0.5 font-mono text-caption-1-semibold text-text-primary">
                npm run worker
              </code>{" "}
              or launch web + worker together with{" "}
              <code className="rounded-md bg-background-primary-default px-1.5 py-0.5 font-mono text-caption-1-semibold text-text-primary">
                npm run dev:all
              </code>
              .
            </p>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
        <p className="text-body-2-regular text-text-secondary">
          Monitoring stores supported messages in your workspace and sends monitored text and recent monitored conversation context to Groq for extraction. Muted messages are not used for AI extraction. Unsupported media is not uploaded; only a manual-review notice is saved. You stay in control of replies. <Link href="/privacy" className="text-accent-600 underline">Data handling details</Link>
        </p>
      </section>

      <Tabs defaultSelectedKey="connection">
        <TabList aria-label="WhatsApp sections">
          <Tab id="connection" icon={RiWhatsappLine}>
            Connection
          </Tab>
          <Tab id="chats" icon={RiChat3Line} count={session.monitoredChatsCount}>
            Monitored chats
          </Tab>
          <Tab id="tester" icon={RiSparklingLine}>
            AI tester
          </Tab>
        </TabList>

        <TabPanel id="connection" className="pt-4">
          <section className="flex max-w-2xl flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-2lg bg-accent-50 text-accent-600">
                  <RiWhatsappLine className="size-6" aria-hidden />
                </span>
                <div>
                  <h2 className="text-title-2-medium text-text-primary">Connect WhatsApp</h2>
                  <p className="mt-0.5 text-body-2-regular text-text-secondary">
                    {isConnected
                      ? `${session.displayName || "Linked account"} · ${session.phoneNumber ?? "Active"}`
                      : "Scan a QR code or pair with your phone number"}
                  </p>
                </div>
              </div>
              <WhatsAppStatusChip
                status={session.connectionStatus}
                workerReachable={workerReachable}
              />
            </div>

            {isConnected ? (
              <div className="flex flex-col gap-4">
                <div className="rounded-2lg bg-background-secondary-default p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                        Linked number
                      </p>
                      <p className="mt-1 text-body-medium text-text-primary" dir="ltr">
                        {session.phoneNumber ?? "Connected"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                        Last connected
                      </p>
                      <p className="mt-1 text-body-medium text-text-primary">
                        {formatRelativeTime(session.lastConnectedAt)}
                      </p>
                    </div>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  leadingIcon={RiLinkUnlinkM}
                  onClick={() => setDisconnectOpen(true)}
                >
                  Disconnect WhatsApp
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <SegmentedControl
                  aria-label="WhatsApp linking method"
                  selectedKeys={new Set([linkMethod])}
                  onSelectionChange={(keys) => {
                    const next = [...keys][0];
                    if (next === "qr" || next === "phone") setLinkMethod(next);
                  }}
                >
                  <SegmentedControlItem id="qr">QR code</SegmentedControlItem>
                  <SegmentedControlItem id="phone">Phone number code</SegmentedControlItem>
                </SegmentedControl>

                {linkMethod === "phone" && (
                  <Input
                    label="WhatsApp phone number (with country code)"
                    placeholder="923001234567"
                    hint="Enter digits with country code (e.g. 92 for Pakistan), without + or spaces."
                    value={pairingPhone}
                    onChange={setPairingPhone}
                    inputDir="ltr"
                  />
                )}

                {session.qrCode && linkMethod === "qr" && (
                  <div className="flex flex-col items-center gap-3 rounded-2lg border border-border-button-default bg-background-secondary-default p-5 text-center">
                    <div className="rounded-2xl bg-foreground-full p-3 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={session.qrCode}
                        alt="WhatsApp pairing QR code"
                        className="size-56 rounded-lg"
                      />
                    </div>
                    <p className="text-body-2-regular text-text-secondary">
                      Open WhatsApp on your phone → <strong>Linked devices</strong> →{" "}
                      <strong>Link a device</strong> and scan this code.
                    </p>
                  </div>
                )}

                {session.pairingCode && (
                  <div className="flex flex-col items-center gap-3 rounded-2lg border border-border-button-default bg-background-secondary-default p-5 text-center">
                    <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                      Your 8-character pairing code
                    </p>
                    <p className="font-mono text-title-1-medium tracking-widest text-text-primary">
                      {session.pairingCode}
                    </p>
                    <Button
                      size="small"
                      variant="secondary"
                      leadingIcon={copiedCode ? RiCheckLine : RiFileCopyLine}
                      onClick={() => void copyText(session.pairingCode, "code")}
                    >
                      {copiedCode ? "Copied code" : "Copy pairing code"}
                    </Button>
                    <p className="text-body-2-regular text-text-secondary">
                      Open WhatsApp → <strong>Linked devices</strong> → <strong>Link a device</strong> →{" "}
                      <strong>Link with phone number instead</strong>.
                    </p>
                  </div>
                )}

                {!session.qrCode && !session.pairingCode && (
                  <div className="rounded-2lg bg-background-secondary-default p-4">
                    <div className="flex items-center gap-3">
                      {linkMethod === "qr" ? (
                        <RiQrCodeLine className="size-5 text-foreground-icon-secondary" aria-hidden />
                      ) : (
                        <RiSmartphoneLine className="size-5 text-foreground-icon-secondary" aria-hidden />
                      )}
                      <div>
                        <p className="text-body-medium text-text-primary">
                          {linkMethod === "qr" ? "QR code pairing" : "Phone number pairing"}
                        </p>
                        <p className="mt-0.5 text-body-2-regular text-text-secondary">
                          {linkMethod === "qr"
                            ? "Open WhatsApp → Linked devices → Link a device."
                            : "Generate an 8-character code and enter it inside WhatsApp on your phone."}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  leadingIcon={
                    connecting || session.connectionStatus === "connecting"
                      ? RiRefreshLine
                      : linkMethod === "qr"
                        ? RiQrCodeLine
                        : RiSmartphoneLine
                  }
                  disabled={
                    connecting || (linkMethod === "phone" && pairingPhone.replace(/\D/g, "").length < 10)
                  }
                  onClick={() => void startConnection()}
                >
                  {connecting
                    ? "Starting session…"
                    : isWaitingForPair
                      ? "Regenerate pairing code"
                      : linkMethod === "qr"
                        ? "Generate QR code"
                        : "Get pairing code"}
                </Button>
              </div>
            )}

            <div className="flex items-start gap-2 border-t border-separator-border pt-4">
              <RiShieldCheckLine
                className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary"
                aria-hidden
              />
              <p className="text-caption-1-regular text-text-tertiary">
                Orderable listens only to 1-to-1 chats (groups & broadcasts are ignored) and never sends replies automatically.
              </p>
            </div>

            {connectionError && (
              <p
                role="alert"
                className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
              >
                {connectionError}
              </p>
            )}
          </section>
        </TabPanel>

        <TabPanel id="chats" className="pt-4">
          {/* Monitored chats management */}
          <section className="flex max-w-3xl flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-title-2-medium text-text-primary">Monitored 1-to-1 chats</h2>
                <p className="mt-1 text-body-2-regular text-text-secondary">
                  {session.monitoredChatsCount} of {session.totalChatsCount} discovered chats monitored
                </p>
              </div>
            </div>

            <SwitchCard
              title="Monitor new chats automatically"
              description="Every new 1-to-1 customer chat is monitored by default. Mute personal contacts below."
              size="sm"
              isSelected={session.autoMonitorNewChats}
              isDisabled={savingAutoMonitor}
              onChange={(selected) => void toggleAutoMonitor(selected)}
            />

            {chats.length > 0 && (
              <SearchField
                aria-label="Filter chats"
                placeholder="Search contacts…"
                value={chatQuery}
                onChange={setChatQuery}
              />
            )}

            {filteredChats.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2lg bg-background-secondary-default px-4 py-8 text-center">
                <RiChat3Line className="size-7 text-foreground-icon-tertiary" aria-hidden />
                <p className="mt-2 text-body-medium text-text-primary">
                  {chats.length === 0 ? "No chats synced yet" : "No matching contacts"}
                </p>
                <p className="mt-1 text-caption-1-regular text-text-secondary">
                  {chats.length === 0
                    ? "Once WhatsApp is linked and messages arrive, contacts appear here so you can mute or monitor each one."
                    : "Try a different contact name or phone number."}
                </p>
              </div>
            ) : (
              <div className="flex max-h-80 flex-col divide-y divide-separator-border overflow-y-auto rounded-2lg border border-border-button-default">
                {filteredChats.map((chat) => (
                  <div key={chat.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-body-medium text-text-primary">
                        {chat.contactName || chat.phoneNumber || chat.chatId}
                      </p>
                      <p className="truncate text-caption-1-regular text-text-tertiary">
                        {chat.lastMessage || chat.phoneNumber || "Direct chat"}
                      </p>
                    </div>
                    <Switch
                      size="sm"
                      aria-label={`Monitor ${chat.contactName || chat.phoneNumber || "chat"}`}
                      isSelected={chat.isMonitored}
                      isDisabled={updatingChatId === chat.id}
                      onChange={(selected) => void toggleChatMonitoring(chat, selected)}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </TabPanel>

        <TabPanel id="tester" className="pt-4">
          <section className="flex max-w-3xl flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
            <div>
              <h2 className="text-title-2-medium text-text-primary">Test order extraction</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                Run Groq structured extraction on Roman Urdu, Urdu, or English messages and optionally save them to Orders.
              </p>
            </div>

          {!groqConfigured && (
            <p className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary">
              Add <code className="font-mono">GROQ_API_KEY</code> to <code className="font-mono">.env.local</code> and restart the server to run live AI extraction.
            </p>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {SAMPLES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSelectedSample(item.key);
                  setTestCustomerName(item.customerName);
                  setTestCustomerPhone(item.customerPhone);
                  setMessage(item.message);
                  setOutput(null);
                  setSavedOrderId(null);
                  setSimError(null);
                }}
                className={cx(
                  "cursor-pointer rounded-2lg border p-3 text-start transition-colors",
                  selectedSample === item.key
                    ? "border-accent-500 bg-accent-50"
                    : "border-border-button-default hover:bg-background-secondary-hover",
                )}
              >
                <p className="text-body-medium text-text-primary">{item.label}</p>
                <p className="mt-1 line-clamp-2 text-caption-1-regular text-text-secondary">
                  {item.message}
                </p>
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Test customer name"
              value={testCustomerName}
              onChange={setTestCustomerName}
            />
            <Input
              label="Test WhatsApp number"
              value={testCustomerPhone}
              onChange={setTestCustomerPhone}
              inputDir="ltr"
            />
          </div>

          <Textarea
            label="Incoming WhatsApp message"
            value={message}
            onChange={setMessage}
            rows={3}
            resize="vertical"
          />

          <SwitchCard
            title="Save detected order to Orders inbox"
            description="Turn on to test the full PostgreSQL + Orders review pipeline end-to-end."
            size="sm"
            isSelected={saveToInbox}
            onChange={setSaveToInbox}
          />

          <Button
            leadingIcon={processing ? RiRefreshLine : RiSparklingLine}
            onClick={() => void runLiveExtraction()}
            disabled={processing || !message.trim() || !groqConfigured}
          >
            {processing
              ? "Extracting with Groq…"
              : saveToInbox
                ? "Extract & save to Orders"
                : "Extract with Groq AI"}
          </Button>

          {simError && (
            <p
              role="alert"
              className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
            >
              {simError}
            </p>
          )}

          {output && (
            <div className="flex flex-col gap-4 rounded-2lg bg-background-secondary-default p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-title-3-semibold text-text-primary">Structured Groq result</h3>
                <span className="rounded-full bg-state-success-base px-2.5 py-1 text-caption-1-semibold text-state-success-text">
                  Validated JSON
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Message type
                  </p>
                  <p className="mt-1 text-body-medium text-text-primary">{output.messageType}</p>
                </div>
                <div>
                  <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Order detected
                  </p>
                  <p className="mt-1 text-body-medium text-text-primary">
                    {output.isOrder ? "Yes" : "No order created"}
                  </p>
                </div>
                <div>
                  <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Confidence
                  </p>
                  <p className="mt-1 text-body-medium tabular-nums text-text-primary">
                    {Math.round(output.confidence * 100)}%
                  </p>
                </div>
                <div>
                  <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Payment & address
                  </p>
                  <p className="mt-1 text-body-2-medium text-text-primary">
                    {output.paymentMethod ?? "—"} · {output.deliveryAddress ?? "No address"}
                  </p>
                </div>
              </div>
              {output.missingInformation.length > 0 && (
                <div>
                  <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Missing information
                  </p>
                  <p className="mt-1 text-body-2-medium text-text-primary">
                    {output.missingInformation.join(", ")}
                  </p>
                </div>
              )}
              <div className="rounded-xl bg-background-primary-default p-3">
                <p className="text-body-regular text-text-primary">{output.summary}</p>
                {output.suggestedReply && (
                  <div className="mt-3 flex items-start justify-between gap-3 border-t border-separator-border pt-3">
                    <p className="text-body-2-regular text-text-secondary" dir="auto">
                      {output.suggestedReply}
                    </p>
                    <Button
                      size="small"
                      variant="secondary"
                      iconOnly
                      leadingIcon={copiedReply ? RiCheckLine : RiFileCopyLine}
                      aria-label="Copy suggested reply"
                      onClick={() => void copyText(output.suggestedReply, "reply")}
                    />
                  </div>
                )}
              </div>
              {output.items.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {output.items.map((item, index) => (
                    <Chip key={`${item.name}-${index}`} color="blue" variant="subtle">
                      {item.quantity} × {item.name}
                      {item.variant ? ` · ${item.variant}` : ""}
                    </Chip>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="flex items-center gap-1.5 text-caption-1-regular text-text-tertiary">
                  <RiCheckLine className="size-3.5" aria-hidden />
                  {savedOrderId
                    ? "Saved to PostgreSQL and added to your Orders inbox."
                    : "Preview only — toggle 'Save detected order' to persist."}
                </p>
                {savedOrderId && (
                  <Link
                    href="/orders"
                    className="inline-flex items-center gap-1 text-caption-1-semibold text-accent-600 underline"
                  >
                    Open in Orders
                    <RiArrowRightLine className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            </div>
          )}
          </section>
        </TabPanel>
      </Tabs>

      <WhatsAppRecovery />

      <AlertDialog
        isOpen={disconnectOpen}
        onOpenChange={setDisconnectOpen}
        title="Disconnect WhatsApp?"
        description="Orderable will log out this linked device and stop receiving new messages until you reconnect. Messages already received may finish processing, and existing orders stay saved."
        confirmLabel="Disconnect"
        pendingLabel="Disconnecting…"
        onConfirm={handleDisconnect}
      >
        {disconnectError && <p role="alert" className="text-body-2-regular text-text-error-primary">{disconnectError}</p>}
      </AlertDialog>
    </div>
  );
}
