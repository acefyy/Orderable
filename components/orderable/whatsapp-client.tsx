"use client";

import { useState } from "react";
import {
  RiCheckLine,
  RiFileCopyLine,
  RiQrCodeLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiSparklingLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Counter } from "@/components/base/badges/counter";
import { Textarea } from "@/components/base/textarea/textarea";
import type { AiExtraction } from "@/lib/ai/schema";

const samples = [
  {
    key: "complete",
    label: "Complete order",
    message: "Assalam o alaikum, 2 black suits chahiye medium size mein. Okara Cantt delivery, COD.",
  },
  { key: "missing-address", label: "Missing address", message: "bhai 3 shirts bhej do, payment COD." },
  { key: "inquiry", label: "Product inquiry", message: "Price kya hai black suit ki?" },
  { key: "fragmented", label: "Fragmented order", message: "Address Okara Cantt. COD kar dena." },
  { key: "modification", label: "Order modification", message: "Actually ek medium aur ek large kar dein." },
  { key: "cancellation", label: "Cancellation request", message: "Jo order diya tha woh cancel kar dein." },
] as const;

type SampleKey = (typeof samples)[number]["key"];

export function WhatsappClient() {
  const [sample, setSample] = useState<SampleKey>("complete");
  const [message, setMessage] = useState<string>(samples[0].message);
  const [output, setOutput] = useState<AiExtraction | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSimulation = async () => {
    setProcessing(true);
    setError(null);
    const response = await fetch("/api/simulate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sample, message }),
    });
    const body = (await response.json()) as { output?: AiExtraction; error?: string };
    if (!response.ok || !body.output) setError(body.error ?? "Unable to process this message");
    else setOutput(body.output);
    setProcessing(false);
  };

  const copy = async (value: string | null) => {
    if (value) await navigator.clipboard.writeText(value);
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header>
        <p className="text-caption-1-semibold uppercase tracking-wide text-accent-600">
          Connection & simulation
        </p>
        <h1 className="mt-2 text-title-1-medium text-text-primary">WhatsApp</h1>
        <p className="mt-1 max-w-2xl text-body-regular text-text-secondary">
          Try a sample conversation to see how Orderable identifies order details.
        </p>
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-2lg bg-accent-50 text-accent-600">
              <RiWhatsappLine className="size-6" aria-hidden />
            </span>
            <div>
              <h2 className="text-title-2-medium text-text-primary">Connect WhatsApp</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">No account connected yet</p>
            </div>
            <Counter color="neutral">Not connected</Counter>
          </div>
          <div className="rounded-2lg bg-background-secondary-default p-4">
            <div className="flex items-center gap-3">
              <RiQrCodeLine className="size-5 text-foreground-icon-secondary" aria-hidden />
              <div>
                <p className="text-body-medium text-text-primary">QR connection</p>
                <p className="mt-0.5 text-body-2-regular text-text-secondary">
                  Open WhatsApp → Linked devices → Link a device.
                </p>
              </div>
            </div>
          </div>
          <Button
            leadingIcon={RiQrCodeLine}
            onClick={() =>
              setError(
                "Account linking is not available in the dashboard yet. You can still try a sample conversation.",
              )
            }
          >
            Start connection
          </Button>
          <div className="flex items-start gap-2 border-t border-separator-border pt-4">
            <RiShieldCheckLine
              className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary"
              aria-hidden
            />
            <p className="text-caption-1-regular text-text-tertiary">
              Simulations do not read your WhatsApp chats or send messages.
            </p>
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiSparklingLine className="size-5 text-accent-600" aria-hidden />
                <p className="text-caption-1-semibold uppercase tracking-wide text-accent-600">
                  Message simulation
                </p>
              </div>
              <h2 className="mt-2 text-title-2-medium text-text-primary">Simulate an incoming message</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                Try realistic Pakistani conversations without a live WhatsApp account.
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {samples.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSample(item.key);
                  setMessage(item.message);
                  setOutput(null);
                }}
                className={`rounded-2lg border p-3 text-start transition-colors ${sample === item.key ? "border-accent-500 bg-accent-50" : "border-border-button-default hover:bg-background-secondary-hover"}`}
              >
                <p className="text-body-medium text-text-primary">{item.label}</p>
                <p className="mt-1 line-clamp-2 text-caption-1-regular text-text-secondary">{item.message}</p>
              </button>
            ))}
          </div>
          <Textarea
            label="Incoming message"
            value={message}
            onChange={setMessage}
            rows={3}
            resize="vertical"
          />
          <Button
            leadingIcon={processing ? RiRefreshLine : RiSparklingLine}
            onClick={runSimulation}
            disabled={processing}
          >
            {processing ? "Processing…" : "Process message"}
          </Button>
          {output && (
            <div className="flex flex-col gap-4 rounded-2lg bg-background-secondary-default p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-title-3-semibold text-text-primary">Structured AI result</h3>
                <span className="rounded-full bg-state-success-base px-2 py-1 text-caption-1-semibold text-state-success-text">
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
                  <p className="mt-1 text-body-medium text-text-primary">
                    {Math.round(output.confidence * 100)}%
                  </p>
                </div>
                <div>
                  <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Missing information
                  </p>
                  <p className="mt-1 text-body-medium text-text-primary">
                    {output.missingInformation.length ? output.missingInformation.join(", ") : "None"}
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-background-primary-default p-3">
                <p className="text-body-regular text-text-primary">{output.summary}</p>
                {output.suggestedReply && (
                  <div className="mt-3 flex items-start justify-between gap-3 border-t border-separator-border pt-3">
                    <p className="text-body-2-regular text-text-secondary">{output.suggestedReply}</p>
                    <Button
                      size="small"
                      variant="secondary"
                      iconOnly
                      leadingIcon={RiFileCopyLine}
                      aria-label="Copy suggested reply"
                      onClick={() => copy(output.suggestedReply)}
                    />
                  </div>
                )}
              </div>
              {output.items.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {output.items.map((item, index) => (
                    <span
                      key={`${item.name}-${index}`}
                      className="rounded-full bg-background-primary-default px-2 py-1 text-caption-1-semibold text-text-secondary"
                    >
                      {item.quantity} × {item.name}
                      {item.variant ? ` · ${item.variant}` : ""}
                    </span>
                  ))}
                </div>
              )}
              <p className="flex items-center gap-1.5 text-caption-1-regular text-text-tertiary">
                <RiCheckLine className="size-3.5" aria-hidden /> Simulation complete. No order was saved.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
