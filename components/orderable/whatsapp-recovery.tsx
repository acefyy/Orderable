"use client";

import { useCallback, useEffect, useState } from "react";
import { RiErrorWarningLine, RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";

type ProcessingIssue = {
  id: string;
  conversationId: string;
  chatId: string;
  customerName: string | null;
  messageType: string;
  content: string;
  timestamp: string;
  processingStatus: "failed" | "awaiting_processing";
  processingError: string | null;
  retryable: boolean;
};

export function WhatsAppRecovery() {
  const [messages, setMessages] = useState<ProcessingIssue[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/whatsapp/failures", { cache: "no-store" });
      if (!response.ok) throw new Error("Processing issues could not be loaded. Try refreshing.");
      const body = await response.json() as { messages: ProcessingIssue[]; hasMore?: boolean };
      setMessages(body.messages);
      setHasMore(body.hasMore === true);
      setError(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Processing issues could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const retry = async (id: string) => {
    setRetryingId(id);
    setNotice(null);
    try {
      const response = await fetch(`/api/whatsapp/failures/${encodeURIComponent(id)}/retry`, { method: "POST" });
      const body = await response.json() as { error?: string; result?: { action?: string } };
      if (!response.ok) throw new Error(body.error ?? "The message could not be retried. Please try again.");
      setNotice(body.result?.action === "no_order"
        ? "Retry complete. The message was processed and did not contain an order."
        : "Retry complete. The latest processing result has been saved.");
      await refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The retry failed.");
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 sm:p-6" aria-labelledby="recovery-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="recovery-heading" className="text-title-2-medium text-text-primary">Message processing</h2>
          <p className="mt-1 max-w-2xl text-body-2-regular text-text-secondary">
            Review messages awaiting extraction or needing attention. Voice notes, photos without captions and other unsupported media need manual review in WhatsApp; Orderable does not upload them to AI.
          </p>
        </div>
        <Button size="small" variant="secondary" leadingIcon={RiRefreshLine} onClick={() => void refresh()}>Refresh issues</Button>
      </div>
      {error && <p role="alert" className="text-body-2-regular text-text-error-primary">{error}</p>}
      {notice && <p role="status" className="text-body-2-regular text-text-secondary">{notice}</p>}
      {loading ? (
        <p role="status" className="text-body-2-regular text-text-tertiary">Loading processing status…</p>
      ) : messages.length === 0 && !error ? (
        <p className="text-body-2-regular text-text-secondary">No pending or failed messages recorded. Messages still queued on an offline worker will appear once delivered to this app.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-separator-border">
          {messages.map((message) => (
            <li key={message.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-body-medium text-text-primary"><RiErrorWarningLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />{message.customerName || "WhatsApp customer"}</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-body-2-regular text-text-secondary" dir="auto">{message.content}</p>
                <p className="mt-1 text-caption-1-regular text-text-tertiary">
                  {new Date(message.timestamp).toLocaleString()} · {message.retryable ? message.processingStatus === "failed" ? "Extraction failed" : "Awaiting processing" : "Manual review required"}
                </p>
                {message.processingError && <p className="mt-1 text-body-2-regular text-text-secondary">{message.processingError}</p>}
              </div>
              {message.retryable && <Button size="small" variant="secondary" disabled={retryingId !== null} onClick={() => void retry(message.id)}>{retryingId === message.id ? "Queuing…" : "Retry extraction"}</Button>}
            </li>
          ))}
        </ul>
      )}
      {hasMore && <p className="text-body-2-regular text-text-tertiary">Showing the most recent issues. Older issues remain stored; resolving these will make more visible.</p>}
    </section>
  );
}
