"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiChat3Line,
  RiDashboardLine,
  RiMapPin2Line,
  RiMessage2Line,
  RiSmartphoneLine,
  RiSparkling2Line,
  RiTimeLine,
} from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import { SearchField } from "@/components/base/search-field/search-field";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { DEMO_ORDERS, DEMO_STATS, DEMO_WEEKLY_ORDERS, type DemoView } from "@/lib/demo-data";
import type { Order } from "@/lib/types";

const NAV_ITEMS: { key: DemoView; label: string; icon: typeof RiDashboardLine }[] = [
  { key: "overview", label: "Overview", icon: RiDashboardLine },
  { key: "orders", label: "Orders", icon: RiChat3Line },
  { key: "whatsapp", label: "WhatsApp", icon: RiSmartphoneLine },
];

function DemoNav({ view, mobile = false }: { view: DemoView; mobile?: boolean }) {
  return (
    <nav aria-label="Demo workspace" className={mobile ? "grid grid-cols-3 gap-1" : "flex flex-col gap-1"}>
      {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
        <Link
          key={key}
          href={`/demo?view=${key}`}
          aria-current={view === key ? "page" : undefined}
          className={`flex items-center gap-2 rounded-2lg px-3 py-2.5 text-body-medium transition-colors focus-visible:outline-2 focus-visible:outline-border-focus-ring ${view === key ? "bg-accent-600 text-text-white shadow-nav-selected" : "text-text-secondary hover:bg-background-secondary-hover"} ${mobile ? "justify-center px-2 text-caption-1-medium" : ""}`}
        >
          <Icon className="size-5 shrink-0" aria-hidden />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

function DemoBanner() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-background-primary-default text-accent-700 shadow-xs">
          <RiSparkling2Line className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-body-medium text-text-primary">Demo workspace <span className="font-normal text-text-secondary">· sample data</span></p>
          <p className="mt-0.5 text-caption-1-regular text-text-secondary">Explore a read-only example. No account or WhatsApp connection required.</p>
        </div>
      </div>
      <ButtonLink href="/sign-up" variant="secondary" size="small" trailingIcon={RiArrowRightLine} className="self-start sm:self-auto">
        Create workspace
      </ButtonLink>
    </div>
  );
}

function MetricCard({ label, value, note, color }: { label: string; value: string; note: string; color: string }) {
  return (
    <section className="rounded-2xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
      <p className="text-body-2-regular text-text-secondary">{label}</p>
      <p className="mt-2 text-title-1-medium tabular-nums text-text-primary">{value}</p>
      <p className={`mt-1 text-caption-1-medium ${color}`}>{note}</p>
    </section>
  );
}

function OrderRow({ order, onSelect }: { order: Order; onSelect: (order: Order) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(order)}
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 border-b border-separator-border px-4 py-4 text-start transition-colors last:border-b-0 hover:bg-background-secondary-hover focus-visible:outline-2 focus-visible:outline-border-focus-ring sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_auto] sm:items-center sm:px-5"
      aria-label={`View sample order from ${order.customerName}`}
    >
      <span className="min-w-0">
        <span className="block truncate text-body-medium text-text-primary">{order.customerName}</span>
        <span className="mt-0.5 block text-caption-1-regular text-text-tertiary">{order.customerPhone}</span>
      </span>
      <span className="col-span-2 min-w-0 text-body-2-regular text-text-secondary sm:col-span-1 sm:truncate">{order.summary}</span>
      <span className="justify-self-start sm:justify-self-end"><OrderStatusChip status={order.status} /></span>
    </button>
  );
}

function OrderList({ onSelect, compact = false }: { onSelect: (order: Order) => void; compact?: boolean }) {
  const [query, setQuery] = useState("");
  const orders = useMemo(() => {
    const filtered = DEMO_ORDERS.filter((order) => `${order.customerName} ${order.summary} ${order.customerPhone}`.toLowerCase().includes(query.toLowerCase()));
    return compact ? filtered.slice(0, 3) : filtered;
  }, [compact, query]);

  return (
    <section className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default">
      <div className="flex flex-col gap-3 border-b border-separator-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="text-title-2-medium text-text-primary">{compact ? "Recent orders" : "All orders"}</h2>
          <p className="mt-1 text-body-2-regular text-text-secondary">Sample orders captured from customer conversations</p>
        </div>
        <SearchField aria-label="Search sample orders" placeholder="Search orders" value={query} onChange={setQuery} className="w-full sm:max-w-56" />
      </div>
      {orders.length ? orders.map((order) => <OrderRow key={order.id} order={order} onSelect={onSelect} />) : (
        <p className="px-5 py-8 text-center text-body-2-regular text-text-secondary">No sample orders match that search.</p>
      )}
    </section>
  );
}

function Overview({ onSelect }: { onSelect: (order: Order) => void }) {
  const max = Math.max(...DEMO_WEEKLY_ORDERS.map(({ count }) => count));
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="Total orders" value={String(DEMO_STATS.total)} note="Across all statuses" color="text-text-secondary" />
        <MetricCard label="Pending review" value={String(DEMO_STATS.pending)} note="Ready for a decision" color="text-status-blue-text" />
        <MetricCard label="Needs information" value={String(DEMO_STATS.needsInformation)} note="Waiting on customer details" color="text-status-yellow-text" />
        <MetricCard label="Confirmed" value={String(DEMO_STATS.confirmed)} note="Approved orders" color="text-status-lime-text" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.55fr)]">
        <section className="rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
          <div>
            <h2 className="text-title-2-medium text-text-primary">Order activity</h2>
            <p className="mt-1 text-body-2-regular text-text-secondary">Orders detected over the last 7 days</p>
          </div>
          <div className="mt-6 grid h-40 grid-cols-7 items-end gap-3" aria-label="Sample order activity: 5, 8, 4, 7, 6, 9, 5 orders">
            {DEMO_WEEKLY_ORDERS.map(({ label, count }) => (
              <div key={label} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="text-caption-2-medium tabular-nums text-text-tertiary">{count}</span>
                <div className="flex h-28 w-full items-end justify-center"><div className="w-full max-w-8 rounded-t-md bg-accent-500" style={{ height: `${(count / max) * 100}%` }} /></div>
                <span className="text-caption-2-regular text-text-tertiary">{label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-title-2-medium text-text-primary">WhatsApp</h2><p className="mt-1 text-body-2-regular text-text-secondary">Example connection state</p></div>
            <Chip color="lime" variant="caption">Connected</Chip>
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-background-secondary-default p-3.5">
            <span className="grid size-10 place-items-center rounded-xl bg-status-lime-background text-status-lime-text"><RiCheckLine className="size-5" aria-hidden /></span>
            <div><p className="text-body-medium text-text-primary">Ready to receive orders</p><p className="text-caption-1-regular text-text-secondary">Sample store · +92 300 000 0000</p></div>
          </div>
          <Link href="/demo?view=whatsapp" className="mt-4 inline-flex items-center gap-1 text-body-medium text-accent-700 hover:underline">View WhatsApp details <RiArrowRightLine className="size-4" aria-hidden /></Link>
        </section>
      </div>
      <OrderList onSelect={onSelect} compact />
    </div>
  );
}

function WhatsAppView() {
  return (
    <section className="max-w-3xl rounded-3xl border border-border-button-default bg-background-primary-default p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-status-lime-background text-status-lime-text"><RiSmartphoneLine className="size-5" aria-hidden /></span><div><h2 className="text-title-2-medium text-text-primary">WhatsApp connection</h2><p className="mt-1 text-body-2-regular text-text-secondary">A preview of the connected store state</p></div></div>
        <Chip color="lime" variant="caption">Connected</Chip>
      </div>
      <dl className="mt-6 divide-y divide-separator-border rounded-2xl border border-border-button-default">
        <div className="flex flex-col gap-1 p-4 sm:flex-row sm:justify-between"><dt className="text-body-2-regular text-text-secondary">Store number</dt><dd className="text-body-medium text-text-primary">+92 300 000 0000</dd></div>
        <div className="flex flex-col gap-1 p-4 sm:flex-row sm:justify-between"><dt className="text-body-2-regular text-text-secondary">Order monitoring</dt><dd className="text-body-medium text-text-primary">Enabled for sample chats</dd></div>
        <div className="flex flex-col gap-1 p-4 sm:flex-row sm:justify-between"><dt className="text-body-2-regular text-text-secondary">Chats monitored</dt><dd className="text-body-medium text-text-primary">12 sample conversations</dd></div>
        <div className="flex flex-col gap-1 p-4 sm:flex-row sm:justify-between"><dt className="text-body-2-regular text-text-secondary">Last activity</dt><dd className="text-body-medium text-text-primary">Today, 10:42 AM</dd></div>
      </dl>
      <div className="mt-5 rounded-2xl bg-background-secondary-default p-4 text-body-2-regular text-text-secondary">This is an example connection for browsing only. Create a workspace to connect your own WhatsApp account.</div>
    </section>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const message = order.messages[0];
  return (
    <>
      <DrawerHeader title={order.customerName} description={order.customerPhone} />
      <DrawerBody className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3"><span className="text-body-2-regular text-text-secondary">Order status</span><OrderStatusChip status={order.status} /></div>
        <div className="rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
          <div className="flex items-center gap-2 text-caption-1-medium text-text-secondary"><RiSparkling2Line className="size-4 text-accent-600" aria-hidden />Extracted order</div>
          <p className="mt-3 text-body-medium text-text-primary">{order.summary}</p>
          <div className="mt-3 space-y-2 text-body-2-regular text-text-secondary">
            {order.items.map((item) => <p key={item.id}>{item.quantity} × {item.itemName}{item.variant ? ` · ${item.variant}` : ""}</p>)}
            <p className="flex items-start gap-2"><RiMapPin2Line className="mt-0.5 size-4 shrink-0" aria-hidden />{order.deliveryAddress ?? "Delivery address not provided"}</p>
            <p>Payment · {order.paymentMethod ?? "Not provided"}</p>
          </div>
          {order.missingInformation.length > 0 && <p className="mt-3 text-caption-1-medium text-status-yellow-text">Still needed · {order.missingInformation.join(", ")}</p>}
        </div>
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-body-medium text-text-primary"><RiMessage2Line className="size-4" aria-hidden />Original message</h3>
          <div className="rounded-2xl bg-status-lime-background/50 p-4 text-body-2-regular leading-6 text-text-primary">{message?.content}</div>
          <p className="mt-2 flex items-center gap-1 text-caption-2-regular text-text-tertiary"><RiTimeLine className="size-3.5" aria-hidden />{message ? new Date(message.timestamp).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" }) : ""}</p>
        </div>
      </DrawerBody>
    </>
  );
}

export function DemoWorkspace({ view }: { view: DemoView }) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const heading = NAV_ITEMS.find((item) => item.key === view)?.label ?? "Overview";
  return (
    <div className="min-h-dvh bg-background-full">
      <div className="mx-auto flex max-w-[1600px] gap-5 p-3 sm:p-5 lg:gap-6 lg:p-6">
        <aside className="sticky top-6 hidden h-[calc(100dvh-3rem)] w-[250px] shrink-0 flex-col gap-4 self-start lg:flex">
          <Link href="/" aria-label="Orderable home" className="block"><BrandLockup /></Link>
          <div className="flex min-h-0 flex-1 flex-col gap-4 rounded-3xl border border-border-button-default bg-background-secondary-default p-3 shadow-sidebar">
            <DemoNav view={view} />
            <div className="mt-auto border-t border-separator-border pt-3"><Link href="/" className="px-3 py-2 text-body-2-regular text-text-secondary hover:text-text-primary">Exit demo</Link></div>
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between gap-3 lg:hidden"><Link href="/" aria-label="Orderable home"><BrandLockup className="px-0" /></Link><Link href="/" className="text-body-2-medium text-text-secondary">Exit demo</Link></div>
          <div className="flex flex-col gap-5">
            <DemoBanner />
            <header className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-caption-1-medium text-text-tertiary">Sample boutique · Lahore, Pakistan</p><h1 className="mt-1 text-title-1-medium text-text-primary">{view === "overview" ? "Good morning, Sana" : heading}</h1><p className="mt-1 max-w-2xl text-body-2-regular text-text-secondary">{view === "overview" ? "Your WhatsApp orders, organized and ready for review." : view === "orders" ? "Browse sample customer orders and their extracted details." : "See how an active order source appears in Orderable."}</p></div></header>
            <div className="lg:hidden"><DemoNav view={view} mobile /></div>
            {view === "overview" ? <Overview onSelect={setSelectedOrder} /> : view === "orders" ? <OrderList onSelect={setSelectedOrder} /> : <WhatsAppView />}
            <footer className="flex flex-col items-start justify-between gap-2 border-t border-separator-border pt-4 text-caption-1-regular text-text-tertiary sm:flex-row sm:items-center"><span>Every name, message, and order here is fictional sample data.</span><Link href="/" className="text-text-secondary hover:text-text-primary">Exit demo</Link></footer>
          </div>
        </main>
      </div>
      <Drawer placement="end" size="lg" isOpen={selectedOrder !== null} onOpenChange={(open) => { if (!open) setSelectedOrder(null); }}>
        {selectedOrder && <OrderDetails order={selectedOrder} />}
      </Drawer>
    </div>
  );
}
