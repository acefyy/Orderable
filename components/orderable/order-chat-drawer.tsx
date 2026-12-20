"use client";

import { useMemo, useState } from "react";
import {
  RiCheckLine,
  RiExternalLinkLine,
  RiFileCopyLine,
  RiFileList3Line,
  RiMapPinLine,
  RiWallet3Line,
  RiWhatsappLine,
} from "@remixicon/react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { DrawerBody, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import { toast } from "@/components/base/toast/toast";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import type { Order } from "@/lib/types";
import { cx } from "@/utils/cx";

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatMessageTime(value: string): string {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function buildWhatsAppUrl(phone: string, text?: string | null): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  const query = text?.trim() ? `?text=${encodeURIComponent(text.trim())}` : "";
  return `https://wa.me/${digits}${query}`;
}

export function OrderChatDrawer({
  order,
  onReviewOrder,
}: {
  order: Order;
  onReviewOrder?: (order: Order) => void;
}) {
  const [copied, setCopied] = useState(false);

  const messages = useMemo(
    () =>
      [...order.messages].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      ),
    [order.messages],
  );

  const whatsappReplyUrl = buildWhatsAppUrl(order.customerPhone, order.suggestedReply);
  const whatsappChatUrl = buildWhatsAppUrl(order.customerPhone);

  const copySuggestion = async () => {
    if (!order.suggestedReply) return;
    try {
      await navigator.clipboard.writeText(order.suggestedReply);
      setCopied(true);
      toast.success("Suggested reply copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy suggested reply");
    }
  };

  return (
    <>
      <DrawerHeader
        title="WhatsApp chat"
        description={`${order.customerName} · ${order.customerPhone}`}
      />
      <DrawerBody className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar size="md" color="blue" initials={initialsFor(order.customerName)} alt={order.customerName} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-body-medium text-text-primary">{order.customerName}</p>
                <OrderStatusChip status={order.status} />
              </div>
              <p className="truncate text-caption-1-regular text-text-tertiary" dir="ltr">
                {order.customerPhone}
              </p>
            </div>
          </div>
          {onReviewOrder && (
            <Button
              size="small"
              variant="secondary"
              leadingIcon={RiFileList3Line}
              onClick={() => onReviewOrder(order)}
            >
              Review order
            </Button>
          )}
        </div>

        <div className="rounded-2xl border border-border-button-default bg-background-primary-default p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {order.items.length > 0 ? (
              order.items.map((item) => (
                <Chip key={item.id} color="blue" variant="subtle">
                  {item.quantity} × {item.itemName}
                  {item.variant ? ` (${item.variant})` : ""}
                </Chip>
              ))
            ) : (
              <span className="text-body-2-medium text-text-primary">{order.summary}</span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-secondary">
            {order.paymentMethod && (
              <span className="inline-flex items-center gap-1">
                <RiWallet3Line className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
                {order.paymentMethod}
              </span>
            )}
            {order.deliveryAddress && (
              <span className="inline-flex items-center gap-1">
                <RiMapPinLine className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
                {order.deliveryAddress}
              </span>
            )}
            {order.missingInformation.length > 0 && (
              <span className="font-medium text-status-yellow-text">
                Missing: {order.missingInformation.join(", ")}
              </span>
            )}
          </div>
        </div>

        {messages.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-border-button-default bg-background-secondary-default p-6 text-center">
            <p className="text-body-medium text-text-primary">No WhatsApp messages linked</p>
            <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
              This order was added manually without a WhatsApp conversation.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default p-4">
            {messages.map((message) => {
              const outgoing = message.direction === "outgoing";
              return (
                <div
                  key={message.id}
                  className={cx("flex flex-col", outgoing ? "items-end" : "items-start")}
                >
                  <div
                    className={cx(
                      "max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-2xs",
                      outgoing
                        ? "rounded-tr-xs bg-accent-500 text-white"
                        : "rounded-tl-xs border border-border-button-default bg-background-primary-default text-text-primary",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words text-body-regular" dir="auto">
                      {message.content}
                    </p>
                  </div>
                  <span className="mt-1 px-1 text-caption-2-regular text-text-tertiary">
                    {outgoing ? "You" : order.customerName} · {formatMessageTime(message.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </DrawerBody>
      <DrawerFooter>
        {order.suggestedReply ? (
          <div className="flex w-full flex-col gap-3">
            <div className="rounded-xl bg-background-secondary-default px-3 py-2">
              <p className="text-caption-2-medium uppercase tracking-wide text-text-tertiary">
                Suggested reply
              </p>
              <p className="mt-0.5 text-body-2-regular text-text-primary" dir="auto">
                {order.suggestedReply}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                size="small"
                variant="secondary"
                leadingIcon={copied ? RiCheckLine : RiFileCopyLine}
                onClick={() => void copySuggestion()}
              >
                {copied ? "Copied" : "Copy reply"}
              </Button>
              {whatsappReplyUrl && (
                <ButtonLink
                  href={whatsappReplyUrl}
                  target="_blank"
                  rel="noreferrer"
                  size="small"
                  leadingIcon={RiWhatsappLine}
                  trailingIcon={RiExternalLinkLine}
                >
                  Send in WhatsApp
                </ButtonLink>
              )}
            </div>
          </div>
        ) : (
          <div className="flex w-full items-center justify-end">
            {whatsappChatUrl && (
              <ButtonLink
                href={whatsappChatUrl}
                target="_blank"
                rel="noreferrer"
                size="small"
                variant="secondary"
                leadingIcon={RiWhatsappLine}
                trailingIcon={RiExternalLinkLine}
              >
                Open in WhatsApp
              </ButtonLink>
            )}
          </div>
        )}
      </DrawerFooter>
    </>
  );
}
