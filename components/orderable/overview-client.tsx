"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RiCheckLine,
  RiErrorWarningLine,
  RiFilter3Line,
  RiInboxArchiveLine,
  RiPulseLine,
  RiRefreshLine,
  RiSparklingLine,
  RiShoppingBag3Line,
  RiWallet3Line,
  RiWhatsappLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import { Notification } from "@/components/base/notification/notification";
import { Popover, PopoverFooter, PopoverHeader, PopoverTrigger } from "@/components/base/popover/popover";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Slider } from "@/components/base/slider/slider";
import { toast } from "@/components/base/toast/toast";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { OrderDetail } from "@/components/orderable/order-detail";
import { OrderStatusChip, WhatsAppStatusChip } from "@/components/orderable/order-status-chip";
import type { Activity, DashboardPayload, Order, OrderStatus } from "@/lib/types";
import { cx } from "@/utils/cx";

const PANEL_CLASS =
  "rounded-3xl border border-border-button-default bg-background-secondary-default p-5";

type FocusScope = "all" | "needs_attention" | "confirmed";

const FOCUS_SCOPE_LABELS: Record<FocusScope, string> = {
  all: "All orders",
  needs_attention: "Needs attention",
  confirmed: "Confirmed",
};

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function getGreeting(firstName: string): string {
  const hour = new Date().getHours();
  const salutation = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${salutation}, ${firstName}`;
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
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-background-inner-default text-foreground-icon-secondary">
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

function MetricBar({
  label,
  value,
  max,
  meta,
  children,
}: {
  label: string;
  value: number;
  max: number;
  meta: string;
  children?: React.ReactNode;
}) {
  const width = value > 0 ? Math.max(8, Math.round((value / Math.max(1, max)) * 100)) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {children}
          <span className="truncate text-body-2-medium text-text-primary">{label}</span>
        </div>
        <span className="shrink-0 text-body-2-medium tabular-nums text-text-secondary">{meta}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-chart-track">
        <div
          className="h-full rounded-full bg-accent-500 transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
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
  const [focusScope, setFocusScope] = useState<FocusScope>("all");
  const [minConfidence, setMinConfidence] = useState(0);
  const router = useRouter();

  const firstName = sellerName.trim().split(/\s+/)[0] || "there";

  const refreshDashboard = useCallback(async (notify = false) => {
    if (notify) setRefreshing(true);
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      if (!response.ok) {
        if (notify) toast.error("Could not refresh the dashboard", { description: "Please try again in a moment." });
        return;
      }
      setData((await response.json()) as DashboardPayload);
      if (notify) toast.success("Dashboard refreshed", { description: "Your order activity is up to date." });
    } catch {
      if (notify) toast.error("Could not refresh the dashboard", { description: "Please check your connection and try again." });
    } finally {
      if (notify) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshDashboard();
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [refreshDashboard]);

  const recentOrders = useMemo(
    () =>
      data.orders
        .filter((order) => {
          if (focusScope === "needs_attention" && !["pending", "needs_information"].includes(order.status)) {
            return false;
          }
          if (focusScope === "confirmed" && order.status !== "confirmed") return false;
          return order.confidence * 100 >= minConfidence;
        })
        .slice(0, 5),
    [data.orders, focusScope, minConfidence],
  );
  const maxDailyCount = useMemo(
    () => Math.max(1, ...data.dailyActivity.map((point) => point.count)),
    [data.dailyActivity],
  );
  const weekTotal = useMemo(
    () => data.dailyActivity.reduce((sum, point) => sum + point.count, 0),
    [data.dailyActivity],
  );
  const maxStatusCount = useMemo(
    () => Math.max(1, data.stats.pending, data.stats.needsInformation, data.stats.confirmed, data.stats.rejected),
    [data.stats],
  );
  const maxItemUnits = useMemo(
    () => Math.max(1, ...data.analytics.topItems.map((item) => item.units)),
    [data.analytics.topItems],
  );
  const maxPaymentCount = useMemo(
    () => Math.max(1, ...data.analytics.paymentMethods.map((method) => method.count)),
    [data.analytics.paymentMethods],
  );

  const handleOrderUpdated = (updated: Order) => {
    setSelectedOrder(updated);
    void refreshDashboard();
  };

  const handleOrderDeleted = () => {
    setSelectedOrder(null);
    void refreshDashboard();
  };

  const wa = data.whatsapp;
  const confidence = data.analytics.confidence;
  const statusRows: Array<{ status: OrderStatus; label: string; count: number }> = [
    { status: "pending", label: "Pending review", count: data.stats.pending },
    { status: "needs_information", label: "Needs information", count: data.stats.needsInformation },
    { status: "confirmed", label: "Confirmed", count: data.stats.confirmed },
    { status: "rejected", label: "Rejected", count: data.stats.rejected },
  ];

  const kpiStats: Stat[] = [
    {
      icon: RiInboxArchiveLine,
      label: "Total orders",
      value: String(data.stats.total),
      delta: `${data.analytics.periodOrderCount} this week`,
      deltaColor: "neutral",
      tone: "blue",
      caption: "WhatsApp and manual orders",
      hint: "All orders captured in this workspace.",
    },
    {
      icon: RiPulseLine,
      label: "Pending review",
      value: String(data.stats.pending),
      delta: data.stats.pending > 0 ? "Needs review" : "All caught up",
      deltaColor: data.stats.pending > 0 ? "lime" : "neutral",
      tone: "purple",
      caption: "Ready for your decision",
      hint: "Orders waiting for confirmation or rejection.",
    },
    {
      icon: RiErrorWarningLine,
      label: "Needs information",
      value: String(data.stats.needsInformation),
      delta: data.stats.needsInformation > 0 ? "Follow up" : "Complete",
      deltaColor: data.stats.needsInformation > 0 ? "rose" : "lime",
      tone: "orange",
      caption: "Missing delivery or item details",
      hint: "Orders with details that still need customer follow-up.",
    },
    {
      icon: RiCheckLine,
      label: "Confirmed",
      value: String(data.stats.confirmed),
      delta: "Approved",
      deltaColor: "lime",
      tone: "emerald",
      caption: "Confirmed by you",
      hint: "Orders approved and ready for fulfillment.",
    },
  ];

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">{getGreeting(firstName)}</h1>
          <p className="mt-1 max-w-2xl text-body-regular text-text-secondary">
            A live view of your WhatsApp order flow, from first message to confirmed order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            leadingIcon={RiRefreshLine}
            disabled={refreshing}
            onClick={() => void refreshDashboard(true)}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
          <PopoverTrigger>
            <Button variant="secondary" leadingIcon={RiFilter3Line}>
              Focus{focusScope !== "all" || minConfidence > 0 ? " active" : ""}
            </Button>
            <Popover className="w-[360px]">
              <PopoverHeader
                title="Focus dashboard"
                description="Filter recent orders without changing your inbox."
              />
              <div className="flex flex-col gap-4">
                <SegmentedControl
                  aria-label="Order focus scope"
                  selectedKeys={new Set([focusScope])}
                  onSelectionChange={(keys) => {
                    const next = [...keys][0];
                    if (next === "all" || next === "needs_attention" || next === "confirmed") {
                      setFocusScope(next);
                    }
                  }}
                  className="w-full justify-between"
                >
                  {(Object.keys(FOCUS_SCOPE_LABELS) as FocusScope[]).map((scope) => (
                    <SegmentedControlItem key={scope} id={scope} className="flex-1">
                      {FOCUS_SCOPE_LABELS[scope]}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
                <div className="rounded-2lg bg-background-secondary-default px-3 pt-3">
                  <Slider
                    label="Minimum confidence"
                    value={minConfidence}
                    onChange={setMinConfidence}
                    minValue={0}
                    maxValue={100}
                    step={5}
                    formatValue={(value) => `${value}%`}
                    thumbLabel="Minimum confidence"
                  />
                  <p className="pb-3 text-caption-1-regular text-text-secondary">
                    Show orders at or above {minConfidence}% confidence.
                  </p>
                </div>
              </div>
              <PopoverFooter>
                <Button
                  variant="ghost"
                  size="small"
                  onClick={() => {
                    setFocusScope("all");
                    setMinConfidence(0);
                  }}
                >
                  Reset filters
                </Button>
              </PopoverFooter>
            </Popover>
          </PopoverTrigger>
        </div>
      </header>

      {(data.stats.pending > 0 || data.stats.needsInformation > 0 || wa.connectionStatus !== "connected") && (
        <div className="flex flex-col gap-3">
          {(data.stats.pending > 0 || data.stats.needsInformation > 0) && (
            <Notification
              status="information"
              dismissible={false}
              title={`${data.stats.pending + data.stats.needsInformation} order${data.stats.pending + data.stats.needsInformation === 1 ? "" : "s"} need your attention`}
              description="Review pending orders and follow up on missing delivery details from your inbox."
              actions={[{ label: "Review orders", variant: "primary", onClick: () => router.push("/orders") }]}
            />
          )}
          {wa.connectionStatus !== "connected" && (
            <Notification
              status="information"
              dismissible={false}
              title={wa.connectionStatus === "qr_ready" ? "WhatsApp is ready to pair" : "Connect WhatsApp to capture orders"}
              description={
                wa.connectionStatus === "qr_ready"
                  ? "Your pairing session is ready. Finish linking the device to start receiving orders."
                  : "Link your business WhatsApp to turn incoming messages into reviewable orders."
              }
              actions={[{ label: "Open WhatsApp setup", variant: "secondary", onClick: () => router.push("/?settings=whatsapp") }]}
            />
          )}
        </div>
      )}

      <StatCards variant="footer" columns={4} stats={kpiStats} />

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiPulseLine className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">Order activity</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                {weekTotal} {weekTotal === 1 ? "order" : "orders"} detected over the last 7 days
              </p>
            </div>
            <Chip variant="subtle" color="blue">Live</Chip>
          </div>
          <div className="mt-8 grid h-48 grid-cols-7 items-end gap-3 px-2" aria-label="Order activity chart">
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
                  <div className="flex h-32 w-full items-end justify-center">
                    <div
                      className={cx(
                        "w-full max-w-9 rounded-t-md transition-[height,background-color] duration-500 motion-reduce:transition-none",
                        point.count > 0 ? "bg-accent-500 group-hover:bg-accent-600" : "bg-chart-track",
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

        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiShoppingBag3Line className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">Order status</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">Where every order stands right now</p>
            </div>
            <Counter color="neutral">{data.stats.total}</Counter>
          </div>
          <div className="mt-6 flex flex-col gap-5">
            {statusRows.map((row) => (
              <MetricBar key={row.status} label={row.label} value={row.count} max={maxStatusCount} meta={String(row.count)}>
                <OrderStatusChip status={row.status} />
              </MetricBar>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <div className={cx(PANEL_CLASS, "xl:col-span-2")}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiShoppingBag3Line className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">Top ordered items</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">The items customers ask for most often</p>
            </div>
            <Chip variant="subtle" color="neutral">Units</Chip>
          </div>
          {data.analytics.topItems.length === 0 ? (
            <p className="mt-6 rounded-2lg bg-background-inner-default p-4 text-body-2-regular text-text-tertiary">
              Item analytics will appear as orders are captured.
            </p>
          ) : (
            <div className="mt-6 flex flex-col gap-5">
              {data.analytics.topItems.map((item, index) => (
                <div key={item.itemName} className="flex items-start gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-background-inner-default text-caption-1-semibold text-text-secondary">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-body-2-medium text-text-primary">{item.itemName}</span>
                      <span className="shrink-0 text-body-2-medium tabular-nums text-text-secondary">
                        {item.units} units
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-chart-track">
                      <div
                        className="h-full rounded-full bg-accent-500 transition-[width] duration-500 motion-reduce:transition-none"
                        style={{ width: `${Math.max(8, Math.round((item.units / maxItemUnits) * 100))}%` }}
                      />
                    </div>
                    <p className="mt-1 text-caption-2-regular text-text-tertiary">
                      Appears in {item.orderCount} {item.orderCount === 1 ? "order" : "orders"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiWallet3Line className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">Payment mix</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">How customers prefer to pay</p>
            </div>
            <Counter color="neutral">{data.stats.total}</Counter>
          </div>
          {data.analytics.paymentMethods.length === 0 ? (
            <p className="mt-6 rounded-2lg bg-background-inner-default p-4 text-body-2-regular text-text-tertiary">
              Payment analytics will appear as orders are captured.
            </p>
          ) : (
            <>
              <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-chart-track" aria-label="Payment method distribution">
                {data.analytics.paymentMethods.map((method) => (
                  <div
                    key={method.method}
                    className="h-full bg-accent-500 first:bg-accent-600 odd:bg-accent-400"
                    style={{ width: `${Math.max(2, Math.round(method.share * 100))}%` }}
                    title={`${method.method}: ${Math.round(method.share * 100)}%`}
                  />
                ))}
              </div>
              <div className="mt-6 flex flex-col gap-4">
                {data.analytics.paymentMethods.map((method) => (
                  <MetricBar
                    key={method.method}
                    label={method.method}
                    value={method.count}
                    max={maxPaymentCount}
                    meta={`${method.count} · ${Math.round(method.share * 100)}%`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiSparklingLine className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">AI extraction quality</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">Confidence across captured orders</p>
            </div>
            <Chip variant="subtle" color={confidence.average >= 0.8 ? "lime" : "neutral"}>
              {formatPercent(confidence.average)} avg
            </Chip>
          </div>
          <div className="mt-6 flex items-end gap-3">
            <p className="text-display-3-medium tabular-nums text-text-primary">{formatPercent(confidence.average)}</p>
            <p className="pb-1 text-body-2-regular text-text-secondary">average confidence</p>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2">
            {[
              { label: "High", value: confidence.high, color: "text-state-success-text" },
              { label: "Medium", value: confidence.medium, color: "text-status-orange-text" },
              { label: "Low", value: confidence.low, color: "text-status-rose-text" },
            ].map((bucket) => (
              <div key={bucket.label} className="rounded-2lg bg-background-inner-default p-3">
                <p className={cx("text-title-3-semibold tabular-nums", bucket.color)}>{bucket.value}</p>
                <p className="mt-1 text-caption-1-regular text-text-secondary">{bucket.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-body-2-regular text-text-secondary">
            {confidence.lowCount > 0
              ? `${confidence.lowCount} ${confidence.lowCount === 1 ? "order needs" : "orders need"} a closer look.`
              : "No low-confidence orders need a closer look."}
          </p>
        </div>

        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiWhatsappLine className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">WhatsApp health</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">Your live order source connection</p>
            </div>
            <WhatsAppStatusChip status={wa.connectionStatus} />
          </div>
          <div className="mt-6 flex items-center gap-3 rounded-2lg bg-background-inner-default p-3.5">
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
          <ButtonLink
            href="/?settings=whatsapp"
            className="mt-4 w-full"
            variant={wa.connectionStatus === "connected" ? "secondary" : "primary"}
            leadingIcon={RiWhatsappLine}
          >
            {wa.connectionStatus === "connected" ? "Manage WhatsApp & chats" : "Connect WhatsApp"}
          </ButtonLink>
        </div>

        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <RiInboxArchiveLine className="size-5 text-foreground-icon-secondary" aria-hidden />
                <h2 className="text-title-2-medium text-text-primary">Needs attention</h2>
              </div>
              <p className="mt-1 text-body-2-regular text-text-secondary">The next decisions in your inbox</p>
            </div>
            <Counter color={data.stats.pending + data.stats.needsInformation > 0 ? "primary" : "neutral"}>
              {data.stats.pending + data.stats.needsInformation}
            </Counter>
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 rounded-2lg bg-background-inner-default p-3">
              <div>
                <p className="text-body-2-medium text-text-primary">Pending review</p>
                <p className="mt-0.5 text-caption-1-regular text-text-tertiary">Ready for your decision</p>
              </div>
              <span className="text-title-3-semibold tabular-nums text-text-primary">{data.stats.pending}</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2lg bg-background-inner-default p-3">
              <div>
                <p className="text-body-2-medium text-text-primary">Missing information</p>
                <p className="mt-0.5 text-caption-1-regular text-text-tertiary">Follow up with the customer</p>
              </div>
              <span className="text-title-3-semibold tabular-nums text-text-primary">{data.stats.needsInformation}</span>
            </div>
          </div>
          <p className="mt-4 text-body-2-regular text-text-secondary">
            Open Orders from the sidebar to review the queue.
          </p>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <div className={PANEL_CLASS}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-title-2-medium text-text-primary">Recent orders</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                {focusScope === "all" && minConfidence === 0
                  ? "The latest orders detected from WhatsApp"
                  : `${FOCUS_SCOPE_LABELS[focusScope]} · ${minConfidence}% minimum confidence`}
              </p>
            </div>
            {(focusScope !== "all" || minConfidence > 0) && (
              <Chip variant="subtle" color="blue">
                Focused
              </Chip>
            )}
          </div>
          {recentOrders.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-2lg bg-background-inner-default px-4 py-10 text-center">
              <RiInboxArchiveLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
              <p className="mt-3 text-body-medium text-text-primary">
                {data.orders.length === 0 ? "No orders yet" : "No orders match this focus"}
              </p>
              <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
                {data.orders.length === 0
                  ? "Connect your WhatsApp or test a sample message to see structured orders arrive here."
                  : "Reset the focus controls or lower the confidence threshold to see more orders."}
              </p>
              {data.orders.length === 0 ? (
                <ButtonLink href="/whatsapp" size="small" variant="secondary" className="mt-4">
                  Go to WhatsApp setup
                </ButtonLink>
              ) : (
                <Button
                  size="small"
                  variant="secondary"
                  className="mt-4"
                  onClick={() => {
                    setFocusScope("all");
                    setMinConfidence(0);
                  }}
                >
                  Reset focus
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-5 flex flex-col divide-y divide-separator-border">
              {recentOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-start transition-colors hover:bg-background-secondary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-body-medium text-text-primary">{order.customerName}</span>
                      <OrderStatusChip status={order.status} />
                    </span>
                    <span className="mt-1 block truncate text-body-2-regular text-text-secondary">{order.summary}</span>
                  </span>
                  <span className="shrink-0 text-end">
                    <span className="block text-body-2-medium tabular-nums text-text-primary">
                      {Math.round(order.confidence * 100)}%
                    </span>
                    <span className="block text-caption-2-regular text-text-tertiary">{formatTime(order.receivedAt)}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={PANEL_CLASS}>
          <h2 className="text-title-2-medium text-text-primary">Recent activity</h2>
          <p className="mt-1 text-body-2-regular text-text-secondary">A clear trail of your order inbox</p>
          {data.activities.length === 0 ? (
            <p className="mt-6 rounded-2lg bg-background-inner-default p-4 text-body-2-regular text-text-tertiary">
              Activity events will appear here as orders are detected, edited, confirmed, or rejected.
            </p>
          ) : (
            <div className="mt-5 flex flex-col gap-4">
              {data.activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3">
                  <ActivityIcon type={activity.type} />
                  <div className="min-w-0">
                    <p className="text-body-medium text-text-primary">{activity.title}</p>
                    <p className="truncate text-body-2-regular text-text-secondary">{activity.description}</p>
                    <p className="mt-0.5 text-caption-2-regular text-text-tertiary">{formatTime(activity.timestamp)}</p>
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
