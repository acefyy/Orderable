"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiErrorWarningLine,
  RiInboxArchiveLine,
  RiPulseLine,
  RiRefreshLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import { OrderDetail } from "@/components/orderable/order-detail";
import { OrderStatusChip, WhatsAppStatusChip } from "@/components/orderable/order-status-chip";
import type { Activity, DashboardPayload, Order } from "@/lib/types";
import { cx } from "@/utils/cx";

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function getGreeting(firstName: string): string {
  const hour = new Date().getHours();
  const salutation = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${salutation}, ${firstName}`;
}

function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: number;
  hint: string;
  tone?: "neutral" | "accent" | "success" | "warning";
}) {
  return (
    <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-body-medium text-text-secondary">{label}</p>
        <span
          className={cx(
            "grid size-9 place-items-center rounded-2lg",
            tone === "accent"
              ? "bg-accent-50 text-accent-600"
              : tone === "success"
                ? "bg-state-success-base text-state-success-text"
                : tone === "warning"
                  ? "bg-status-yellow-background text-status-yellow-text"
                  : "bg-background-secondary-default text-foreground-icon-secondary",
          )}
        >
          {tone === "success" ? (
            <RiCheckLine className="size-5" aria-hidden />
          ) : tone === "accent" ? (
            <RiPulseLine className="size-5" aria-hidden />
          ) : tone === "warning" ? (
            <RiErrorWarningLine className="size-5" aria-hidden />
          ) : (
            <RiInboxArchiveLine className="size-5" aria-hidden />
          )}
        </span>
      </div>
      <p className="mt-4 text-title-1-medium tabular-nums text-text-primary">{value}</p>
      <p className="mt-1 text-body-2-regular text-text-tertiary">{hint}</p>
    </div>
  );
}

function ActivityIcon({ type }: { type: Activity["type"] }) {
  const Icon =
    type === "confirmed"
      ? RiCheckLine
      : type === "missing"
        ? RiErrorWarningLine
        : type === "rejected"
          ? RiInboxArchiveLine
          : RiPulseLine;
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-background-secondary-default text-foreground-icon-secondary">
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

export function OverviewClient({
  initialData,
  sellerName,
}: {
  initialData: DashboardPayload;
  sellerName: string;
}) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const firstName = sellerName.trim().split(/\s+/)[0] || "there";

  const refreshDashboard = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      if (response.ok) {
        const next = (await response.json()) as DashboardPayload;
        setData(next);
      }
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshDashboard(true);
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [refreshDashboard]);

  const recentOrders = useMemo(() => data.orders.slice(0, 5), [data.orders]);
  const maxDailyCount = useMemo(
    () => Math.max(1, ...data.dailyActivity.map((point) => point.count)),
    [data.dailyActivity],
  );
  const weekTotal = useMemo(
    () => data.dailyActivity.reduce((sum, point) => sum + point.count, 0),
    [data.dailyActivity],
  );

  const handleOrderUpdated = (updated: Order) => {
    setSelectedOrder(updated);
    void refreshDashboard(true);
  };

  const handleOrderDeleted = () => {
    setSelectedOrder(null);
    void refreshDashboard(true);
  };

  const wa = data.whatsapp;

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-caption-1-semibold uppercase tracking-wide text-accent-600">Order inbox</p>
          <h1 className="mt-2 text-title-1-medium text-text-primary">{getGreeting(firstName)}</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Your WhatsApp orders, organized automatically and ready for your review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leadingIcon={RiRefreshLine}
            disabled={refreshing}
            onClick={() => void refreshDashboard()}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
          <ButtonLink href="/orders" variant="primary" trailingIcon={RiArrowRightLine}>
            View all orders
          </ButtonLink>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Order summary">
        <StatCard label="Total detected orders" value={data.stats.total} hint="Across your monitored chats" />
        <StatCard
          label="Pending review"
          value={data.stats.pending}
          hint="Ready for your decision"
          tone="accent"
        />
        <StatCard
          label="Needs information"
          value={data.stats.needsInformation}
          hint="Missing delivery or item details"
          tone="warning"
        />
        <StatCard
          label="Confirmed orders"
          value={data.stats.confirmed}
          hint="Approved by you"
          tone="success"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-title-2-medium text-text-primary">Order activity</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                {weekTotal} {weekTotal === 1 ? "order" : "orders"} detected over the last 7 days
              </p>
            </div>
          </div>
          <div className="mt-8 grid h-44 grid-cols-7 items-end gap-3 px-2" aria-label="Order activity chart">
            {data.dailyActivity.map((point) => {
              const barHeight = point.count === 0 ? 6 : Math.max(14, Math.round((point.count / maxDailyCount) * 100));
              return (
                <div
                  key={point.date}
                  className="group flex h-full flex-col items-center justify-end gap-2"
                  title={`${point.date}: ${point.count} order${point.count === 1 ? "" : "s"}`}
                >
                  <span className="text-caption-2-medium tabular-nums text-text-tertiary transition-colors group-hover:text-text-primary">
                    {point.count}
                  </span>
                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      className={cx(
                        "w-full max-w-8 rounded-t-md transition-colors",
                        point.count > 0
                          ? "bg-accent-400 group-hover:bg-accent-500"
                          : "bg-chart-track",
                      )}
                      style={{ height: `${barHeight}%` }}
                    />
                  </div>
                  <span className="text-caption-2-regular text-text-tertiary">{point.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-title-2-medium text-text-primary">WhatsApp status</h2>
                <p className="mt-1 text-body-2-regular text-text-secondary">
                  Your live order source connection
                </p>
              </div>
              <WhatsAppStatusChip status={wa.connectionStatus} />
            </div>
            <div className="mt-6 flex items-center gap-3 rounded-2lg bg-background-secondary-default p-3.5">
              <span
                className={cx(
                  "size-2.5 shrink-0 rounded-full",
                  wa.connectionStatus === "connected"
                    ? "bg-state-success-text"
                    : wa.connectionStatus === "qr_ready" || wa.connectionStatus === "connecting"
                      ? "bg-accent-500"
                      : "bg-foreground-icon-tertiary",
                )}
              />
              <div className="min-w-0">
                <p className="truncate text-body-medium text-text-primary">
                  {wa.connectionStatus === "connected"
                    ? wa.displayName || wa.phoneNumber || "WhatsApp connected"
                    : wa.connectionStatus === "qr_ready"
                      ? "Pairing ready to scan"
                      : "No WhatsApp account linked"}
                </p>
                <p className="truncate text-body-2-regular text-text-secondary">
                  {wa.connectionStatus === "connected"
                    ? `${wa.phoneNumber ?? "Linked"} · ${wa.monitoredChatsCount} monitored chat${wa.monitoredChatsCount === 1 ? "" : "s"}`
                    : "Link your business WhatsApp to detect incoming orders."}
                </p>
              </div>
            </div>
          </div>
          <ButtonLink
            href="/whatsapp"
            className="mt-4 w-full"
            variant={wa.connectionStatus === "connected" ? "secondary" : "primary"}
            leadingIcon={RiWhatsappLine}
          >
            {wa.connectionStatus === "connected" ? "Manage WhatsApp & chats" : "Connect WhatsApp"}
          </ButtonLink>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-title-2-medium text-text-primary">Recent orders</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                The latest orders detected from WhatsApp
              </p>
            </div>
            <ButtonLink href="/orders" size="small" variant="ghost">
              See all
            </ButtonLink>
          </div>
          {recentOrders.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-2lg bg-background-secondary-default px-4 py-10 text-center">
              <RiInboxArchiveLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
              <p className="mt-3 text-body-medium text-text-primary">No orders yet</p>
              <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
                Connect your WhatsApp or test a sample message to see structured orders arrive here.
              </p>
              <ButtonLink href="/whatsapp" size="small" variant="secondary" className="mt-4">
                Go to WhatsApp setup
              </ButtonLink>
            </div>
          ) : (
            <div className="mt-5 flex flex-col divide-y divide-separator-border">
              {recentOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-start transition-colors hover:bg-background-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-body-medium text-text-primary">
                        {order.customerName}
                      </span>
                      <OrderStatusChip status={order.status} />
                    </span>
                    <span className="mt-1 block truncate text-body-2-regular text-text-secondary">
                      {order.summary}
                    </span>
                  </span>
                  <span className="shrink-0 text-end">
                    <span className="block text-body-2-medium tabular-nums text-text-primary">
                      {Math.round(order.confidence * 100)}%
                    </span>
                    <span className="block text-caption-2-regular text-text-tertiary">
                      {formatTime(order.receivedAt)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <h2 className="text-title-2-medium text-text-primary">Recent activity</h2>
          <p className="mt-1 text-body-2-regular text-text-secondary">A clear trail of your order inbox</p>
          {data.activities.length === 0 ? (
            <p className="mt-6 rounded-2lg bg-background-secondary-default p-4 text-body-2-regular text-text-tertiary">
              Activity events will appear here as orders are detected, edited, confirmed, or rejected.
            </p>
          ) : (
            <div className="mt-5 flex flex-col gap-4">
              {data.activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3">
                  <ActivityIcon type={activity.type} />
                  <div className="min-w-0">
                    <p className="text-body-medium text-text-primary">{activity.title}</p>
                    <p className="truncate text-body-2-regular text-text-secondary">
                      {activity.description}
                    </p>
                    <p className="mt-0.5 text-caption-2-regular text-text-tertiary">
                      {formatTime(activity.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {selectedOrder && (
        <Drawer isOpen onOpenChange={(open) => !open && setSelectedOrder(null)} placement="end" size="lg">
          <OrderDetail
            key={selectedOrder.id}
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
            onOrderUpdated={handleOrderUpdated}
            onOrderDeleted={handleOrderDeleted}
          />
        </Drawer>
      )}
    </div>
  );
}
