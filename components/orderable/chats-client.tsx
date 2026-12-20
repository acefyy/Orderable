"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RiArrowLeftLine,
  RiChat3Line,
  RiCheckLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiFileCopyLine,
  RiFileList3Line,
  RiMapPinLine,
  RiRefreshLine,
  RiWallet3Line,
  RiWhatsappLine,
} from "@remixicon/react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Counter } from "@/components/base/badges/counter";
import { Chip } from "@/components/base/badges/chip";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import { SearchField } from "@/components/base/search-field/search-field";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { toast } from "@/components/base/toast/toast";
import { OrderDetail } from "@/components/orderable/order-detail";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import type { StatusFilter } from "@/components/application/data-table/data-table";
import type { Order, Product } from "@/lib/types";
import { cx } from "@/utils/cx";

const AVATAR_COLORS = ["blue", "lime", "pink", "neutral"] as const;

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "needs_information", label: "Needs info" },
  { id: "confirmed", label: "Confirmed" },
  { id: "rejected", label: "Rejected" },
];

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function avatarColorFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function formatThreadTime(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return new Intl.DateTimeFormat("en-PK", { hour: "numeric", minute: "2-digit" }).format(date);
  }

  return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short" }).format(date);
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

function lastActivity(order: Order): string {
  return order.messages.at(-1)?.timestamp ?? order.receivedAt;
}

export function ChatsClient({
  initialOrders,
  initialProducts = [],
  isDemo = false,
}: {
  initialOrders: Order[];
  initialProducts?: Product[];
  isDemo?: boolean;
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);

  const refreshOrders = useCallback(
    async (silent = false) => {
      if (isDemo) {
        if (!silent) toast.success("Demo workspace", { description: "Sample chats are up to date." });
        return;
      }
      if (!silent) setRefreshing(true);
      try {
        const response = await fetch("/api/orders", { cache: "no-store" });
        if (response.ok) {
          const body = (await response.json()) as { orders: Order[] };
          setOrders(body.orders);
        }
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [isDemo],
  );

  useEffect(() => {
    if (isDemo) return;
    const interval = window.setInterval(() => {
      void refreshOrders(true);
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [isDemo, refreshOrders]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter((order) => {
        if (statusFilter !== "all" && order.status !== statusFilter) return false;
        if (!q) return true;
        const haystack = [
          order.customerName,
          order.customerPhone,
          order.summary,
          order.deliveryAddress ?? "",
          ...order.items.map((item) => item.itemName),
          ...order.messages.map((msg) => msg.content),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => new Date(lastActivity(b)).getTime() - new Date(lastActivity(a)).getTime());
  }, [orders, query, statusFilter]);

  const activeOrder = useMemo(() => {
    if (filteredOrders.length === 0) return null;
    return filteredOrders.find((order) => order.id === selectedOrderId) ?? filteredOrders[0];
  }, [filteredOrders, selectedOrderId]);

  const activeMessages = useMemo(() => {
    if (!activeOrder) return [];
    return [...activeOrder.messages].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );
  }, [activeOrder]);

  const statusCounts = useMemo(
    () => ({
      all: orders.length,
      pending: orders.filter((order) => order.status === "pending").length,
      needs_information: orders.filter((order) => order.status === "needs_information").length,
      confirmed: orders.filter((order) => order.status === "confirmed").length,
      rejected: orders.filter((order) => order.status === "rejected").length,
    }),
    [orders],
  );

  const handleOrderUpdated = (updated: Order) => {
    setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setReviewOrder((current) => (current?.id === updated.id ? updated : current));
  };

  const copySuggestedReply = async (order: Order) => {
    if (!order.suggestedReply) return;
    try {
      await navigator.clipboard.writeText(order.suggestedReply);
      setCopiedOrderId(order.id);
      toast.success("Suggested reply copied");
      window.setTimeout(() => {
        setCopiedOrderId((current) => (current === order.id ? null : current));
      }, 1800);
    } catch {
      toast.error("Could not copy suggested reply");
    }
  };

  const openThread = (orderId: string) => {
    setSelectedOrderId(orderId);
    setMobileThreadOpen(true);
  };

  const whatsappUrl = activeOrder
    ? buildWhatsAppUrl(activeOrder.customerPhone, activeOrder.suggestedReply)
    : null;
  const whatsappChatUrl = activeOrder ? buildWhatsAppUrl(activeOrder.customerPhone) : null;

  return (
    <div className="flex flex-col gap-6 pb-8">
      <PageBreadcrumb current="Chats" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">Chats</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Every WhatsApp conversation behind your orders, in one inbox.
          </p>
        </div>
        <Button
          variant="secondary"
          leadingIcon={RiRefreshLine}
          disabled={refreshing}
          onClick={() => void refreshOrders()}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          aria-label="Filter chat threads by status"
          selectedKeys={[statusFilter]}
          onSelectionChange={(keys) => {
            const next = [...keys][0];
            if (next) setStatusFilter(String(next) as StatusFilter);
          }}
        >
          {STATUS_FILTERS.map((filter) => (
            <SegmentedControlItem key={filter.id} id={filter.id}>
              <span className="inline-flex items-center gap-1.5">
                {filter.label}
                <Counter color={statusFilter === filter.id ? "primary" : "neutral"}>
                  {statusCounts[filter.id]}
                </Counter>
              </span>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <p className="text-caption-1-regular text-text-tertiary">
          {filteredOrders.length} {filteredOrders.length === 1 ? "conversation" : "conversations"}
        </p>
      </div>

      <div className="grid min-h-[560px] overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs lg:h-[680px] lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Left pane: thread list */}
        <section
          aria-label="Customer chat threads"
          className={cx(
            "flex min-h-0 flex-col border-separator-border bg-background-primary-default lg:border-e",
            mobileThreadOpen ? "hidden lg:flex" : "flex",
          )}
        >
          <div className="border-b border-separator-border p-3">
            <SearchField
              aria-label="Search chats"
              placeholder="Search customer, item, or message..."
              value={query}
              onChange={setQuery}
              className="w-full"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {filteredOrders.length === 0 ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-4 text-center">
                <RiChat3Line className="size-8 text-foreground-icon-tertiary" aria-hidden />
                <p className="mt-2 text-body-medium text-text-primary">No matching chats</p>
                <p className="mt-1 text-caption-1-regular text-text-tertiary">
                  Try another search or status filter.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {filteredOrders.map((order) => {
                  const isSelected = activeOrder?.id === order.id;
                  const latestMessage = order.messages.at(-1);
                  const preview = latestMessage?.content || order.summary;
                  const timestamp = lastActivity(order);

                  return (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => openThread(order.id)}
                        aria-current={isSelected ? "true" : undefined}
                        className={cx(
                          "flex w-full cursor-pointer items-start gap-3 rounded-2xl p-3 text-start transition-colors",
                          isSelected
                            ? "bg-background-secondary-default ring-1 ring-border-button-default"
                            : "hover:bg-background-secondary-hover",
                        )}
                      >
                        <Avatar
                          size="md"
                          color={avatarColorFor(order.customerName)}
                          initials={initialsFor(order.customerName)}
                          alt={order.customerName}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-body-medium text-text-primary">
                              {order.customerName}
                            </p>
                            <span className="shrink-0 text-caption-2-regular tabular-nums text-text-tertiary">
                              {formatThreadTime(timestamp)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-caption-1-regular text-text-secondary" dir="auto">
                            {preview}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <OrderStatusChip status={order.status} />
                            {order.messages.length > 0 && (
                              <span className="text-caption-2-regular tabular-nums text-text-tertiary">
                                {order.messages.length} {order.messages.length === 1 ? "msg" : "msgs"}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Right pane: active conversation thread */}
        <section
          aria-label="Selected chat thread"
          className={cx(
            "flex min-h-0 flex-col bg-background-secondary-default",
            mobileThreadOpen ? "flex" : "hidden lg:flex",
          )}
        >
          {!activeOrder ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center px-6 text-center">
              <RiChat3Line className="size-10 text-foreground-icon-tertiary" aria-hidden />
              <p className="mt-3 text-title-3-semibold text-text-primary">Select a chat</p>
              <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
                Choose a customer conversation on the left to read messages and review their order.
              </p>
            </div>
          ) : (
            <>
              {/* Thread header */}
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-separator-border bg-background-primary-default px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <Button
                    size="small"
                    variant="ghost"
                    iconOnly
                    leadingIcon={RiArrowLeftLine}
                    aria-label="Back to chats"
                    onClick={() => setMobileThreadOpen(false)}
                    className="lg:hidden"
                  />
                  <Avatar
                    size="md"
                    color={avatarColorFor(activeOrder.customerName)}
                    initials={initialsFor(activeOrder.customerName)}
                    alt={activeOrder.customerName}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-title-3-semibold text-text-primary">
                        {activeOrder.customerName}
                      </h2>
                      <OrderStatusChip status={activeOrder.status} />
                    </div>
                    <p className="truncate text-caption-1-regular text-text-tertiary" dir="ltr">
                      {activeOrder.customerPhone}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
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
                      WhatsApp
                    </ButtonLink>
                  )}
                  <Button
                    size="small"
                    leadingIcon={RiFileList3Line}
                    onClick={() => setReviewOrder(activeOrder)}
                  >
                    Review order
                  </Button>
                </div>
              </header>

              {/* Order summary strip */}
              <div className="border-b border-separator-border bg-background-primary-default/70 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  {activeOrder.items.length > 0 ? (
                    activeOrder.items.map((item) => (
                      <Chip key={item.id} color="blue" variant="subtle">
                        {item.quantity} x {item.itemName}
                        {item.variant ? ` (${item.variant})` : ""}
                      </Chip>
                    ))
                  ) : (
                    <span className="text-body-2-medium text-text-primary">{activeOrder.summary}</span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-secondary">
                  {activeOrder.paymentMethod && (
                    <span className="inline-flex items-center gap-1">
                      <RiWallet3Line className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
                      {activeOrder.paymentMethod}
                    </span>
                  )}
                  {activeOrder.deliveryAddress && (
                    <span className="inline-flex items-center gap-1">
                      <RiMapPinLine className="size-3.5 text-foreground-icon-tertiary" aria-hidden />
                      {activeOrder.deliveryAddress}
                    </span>
                  )}
                  {activeOrder.missingInformation.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-caption-1-medium text-status-yellow-text">
                      <RiErrorWarningLine className="size-3.5" aria-hidden />
                      Missing: {activeOrder.missingInformation.join(", ")}
                    </span>
                  )}
                </div>
              </div>

              {/* Messages */}
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                {activeMessages.length === 0 ? (
                  <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-border-button-default bg-background-primary-default/60 p-6 text-center">
                    <p className="text-body-medium text-text-primary">No WhatsApp messages linked</p>
                    <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
                      This order was added manually. Click &ldquo;Review order&rdquo; above to edit items or status.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {activeMessages.map((message) => {
                      const outgoing = message.direction === "outgoing";
                      return (
                        <div
                          key={message.id}
                          className={cx("flex flex-col", outgoing ? "items-end" : "items-start")}
                        >
                          <div
                            className={cx(
                              "max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-2xs sm:max-w-[72%]",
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
                            {outgoing ? "You" : activeOrder.customerName} · {formatMessageTime(message.timestamp)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Suggested reply / quick reply bar */}
              <footer className="border-t border-separator-border bg-background-primary-default px-4 py-3 sm:px-5">
                {activeOrder.suggestedReply ? (
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 rounded-xl bg-background-secondary-default px-3 py-2">
                      <p className="text-caption-2-medium uppercase tracking-wide text-text-tertiary">
                        Suggested reply
                      </p>
                      <p className="mt-0.5 text-body-2-regular text-text-primary" dir="auto">
                        {activeOrder.suggestedReply}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="small"
                        variant="secondary"
                        leadingIcon={copiedOrderId === activeOrder.id ? RiCheckLine : RiFileCopyLine}
                        onClick={() => void copySuggestedReply(activeOrder)}
                      >
                        {copiedOrderId === activeOrder.id ? "Copied" : "Copy reply"}
                      </Button>
                      {whatsappUrl && (
                        <ButtonLink
                          href={whatsappUrl}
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-caption-1-regular text-text-tertiary">
                      Open this chat in WhatsApp to reply directly to {activeOrder.customerName}.
                    </p>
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
              </footer>
            </>
          )}
        </section>
      </div>

      {reviewOrder && (
        <Drawer isOpen onOpenChange={(open) => !open && setReviewOrder(null)} placement="end" size="lg">
          <OrderDetail
            key={reviewOrder.id}
            order={reviewOrder}
            products={initialProducts.filter((product) => product.isActive)}
            isDemo={isDemo}
            onClose={() => setReviewOrder(null)}
            onOrderUpdated={handleOrderUpdated}
            onOrderDeleted={(orderId) => {
              setOrders((current) => current.filter((item) => item.id !== orderId));
              setReviewOrder(null);
            }}
            onOpenChat={(order) => {
              setReviewOrder(null);
              openThread(order.id);
            }}
          />
        </Drawer>
      )}
    </div>
  );
}

