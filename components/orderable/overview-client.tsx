"use client";

import { useMemo, useState } from "react";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiErrorWarningLine,
  RiInboxArchiveLine,
  RiPulseLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import type { Activity, DashboardStats, Order } from "@/lib/types";
import { OrderDetail } from "@/components/orderable/order-detail";
import { cx } from "@/utils/cx";

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-PK", { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function StatusPill({ status }: { status: Order["status"] }) {
  const labels = {
    pending: "Pending",
    needs_information: "Needs information",
    confirmed: "Confirmed",
    rejected: "Rejected",
  };
  const styles = {
    pending: "bg-accent-50 text-accent-700",
    needs_information: "bg-background-tertiary-default text-text-secondary",
    confirmed: "bg-state-success-base text-state-success-text",
    rejected: "bg-background-tertiary-default text-text-tertiary",
  };
  return (
    <span className={cx("inline-flex rounded-full px-2 py-1 text-caption-1-semibold", styles[status])}>
      {labels[status]}
    </span>
  );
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
  tone?: "neutral" | "accent" | "success";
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
                : "bg-background-secondary-default text-foreground-icon-secondary",
          )}
        >
          {tone === "success" ? (
            <RiCheckLine className="size-5" aria-hidden />
          ) : tone === "accent" ? (
            <RiPulseLine className="size-5" aria-hidden />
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
  stats,
  orders,
  activities,
}: {
  stats: DashboardStats;
  orders: Order[];
  activities: Activity[];
}) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const recentOrders = useMemo(() => orders.slice(0, 4), [orders]);

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-caption-1-semibold uppercase tracking-wide text-accent-600">Order inbox</p>
          <h1 className="mt-2 text-title-1-medium text-text-primary">Good morning, Ayesha</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Your WhatsApp orders, organized automatically and ready for review.
          </p>
        </div>
        <ButtonLink href="/orders" variant="secondary" trailingIcon={RiArrowRightLine}>
          View all orders
        </ButtonLink>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Order summary">
        <StatCard label="Total detected orders" value={stats.total} hint="Across your monitored chats" />
        <StatCard label="Pending review" value={stats.pending} hint="Ready for your decision" tone="accent" />
        <StatCard label="Needs information" value={stats.needsInformation} hint="Missing important details" />
        <StatCard label="Confirmed orders" value={stats.confirmed} hint="Approved by you" tone="success" />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-title-2-medium text-text-primary">Order activity</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">
                Detected orders over the last 7 days
              </p>
            </div>
          </div>
          <div className="mt-8 grid h-40 grid-cols-7 items-end gap-3 px-2" aria-label="Order activity chart">
            {[26, 48, 35, 64, 52, 78, 42].map((height, index) => (
              <div key={index} className="flex h-full flex-col items-center justify-end gap-2">
                <div
                  className="w-full max-w-8 rounded-t-md bg-accent-200 transition-colors hover:bg-accent-400"
                  style={{ height: `${height}%` }}
                />
                <span className="text-caption-2-regular text-text-tertiary">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-title-2-medium text-text-primary">WhatsApp status</h2>
              <p className="mt-1 text-body-2-regular text-text-secondary">Your order source connection</p>
            </div>
            <RiWhatsappLine className="size-6 text-accent-600" aria-hidden />
          </div>
          <div className="mt-6 flex items-center gap-3 rounded-2lg bg-background-secondary-default p-3">
            <span className="size-2.5 rounded-full bg-state-success-text" />
            <div className="min-w-0">
              <p className="text-body-medium text-text-primary">Ready to connect</p>
              <p className="truncate text-body-2-regular text-text-secondary">No WhatsApp account linked</p>
            </div>
          </div>
          <ButtonLink
            href="/whatsapp"
            className="mt-4 w-full"
            variant="secondary"
            leadingIcon={RiWhatsappLine}
          >
            Connect WhatsApp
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
          <div className="mt-5 flex flex-col divide-y divide-separator-border">
            {recentOrders.map((order) => (
              <Button
                key={order.id}
                variant="ghost"
                className="flex h-auto w-full items-center justify-between gap-4 rounded-none px-0 py-3 text-start hover:bg-transparent"
                onClick={() => setSelectedOrder(order)}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-body-medium text-text-primary">{order.customerName}</span>
                    <StatusPill status={order.status} />
                  </span>
                  <span className="mt-1 block truncate text-body-2-regular text-text-secondary">
                    {order.summary}
                  </span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-body-2-medium text-text-primary">
                    {Math.round(order.confidence * 100)}%
                  </span>
                  <span className="block text-caption-2-regular text-text-tertiary">
                    {formatTime(order.receivedAt)}
                  </span>
                </span>
              </Button>
            ))}
          </div>
        </div>
        {selectedOrder && (
          <Drawer isOpen onOpenChange={(open) => !open && setSelectedOrder(null)} placement="end" size="lg">
            <OrderDetail order={selectedOrder} onClose={() => setSelectedOrder(null)} />
          </Drawer>
        )}

        <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <h2 className="text-title-2-medium text-text-primary">Recent activity</h2>
          <p className="mt-1 text-body-2-regular text-text-secondary">A clear trail of your order inbox</p>
          <div className="mt-5 flex flex-col gap-4">
            {activities.map((activity) => (
              <div key={activity.id} className="flex items-start gap-3">
                <ActivityIcon type={activity.type} />
                <div className="min-w-0">
                  <p className="text-body-medium text-text-primary">{activity.title}</p>
                  <p className="truncate text-body-2-regular text-text-secondary">{activity.description}</p>
                  <p className="mt-0.5 text-caption-2-regular text-text-tertiary">
                    {formatTime(activity.timestamp)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
