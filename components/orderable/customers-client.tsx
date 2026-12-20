"use client";

import { useMemo, useState } from "react";
import { RiGroupLine, RiMapPin2Line, RiPhoneLine, RiShoppingBag3Line } from "@remixicon/react";
import { Counter } from "@/components/base/badges/counter";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import { SearchField } from "@/components/base/search-field/search-field";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import type { Order } from "@/lib/types";

interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  latestAddress: string | null;
  totalOrders: number;
  confirmedOrders: number;
  latestOrderAt: string;
  latestOrder: Order;
  orders: Order[];
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function CustomersClient({ initialOrders }: { initialOrders: Order[] }) {
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const customers = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();

    const sortedOrders = [...initialOrders].sort(
      (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
    );

    for (const order of sortedOrders) {
      const key = order.customerPhone.trim() || order.customerName.trim().toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: order.customerName,
          phone: order.customerPhone,
          latestAddress: order.deliveryAddress,
          totalOrders: 1,
          confirmedOrders: order.status === "confirmed" ? 1 : 0,
          latestOrderAt: order.receivedAt,
          latestOrder: order,
          orders: [order],
        });
      } else {
        existing.totalOrders += 1;
        if (order.status === "confirmed") existing.confirmedOrders += 1;
        if (!existing.latestAddress && order.deliveryAddress) {
          existing.latestAddress = order.deliveryAddress;
        }
        existing.orders.push(order);
      }
    }

    return [...map.values()];
  }, [initialOrders]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return customers;
    return customers.filter((customer) =>
      `${customer.name} ${customer.phone} ${customer.latestAddress ?? ""}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [customers, query]);

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.key === selectedKey) ?? null,
    [customers, selectedKey],
  );

  return (
    <div className="flex flex-col gap-6 pb-8">
      <PageBreadcrumb current="Customers" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">Customers</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Every customer who has placed an order, with their delivery details and order history.
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchField
            aria-label="Search customers"
            placeholder="Search name, phone, or area"
            value={query}
            onChange={setQuery}
          />
        </div>
      </header>

      <section className="rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
        <div className="flex items-center justify-between gap-3 border-b border-separator-border pb-4">
          <div className="flex items-center gap-2">
            <RiGroupLine className="size-5 text-foreground-icon-secondary" aria-hidden />
            <h2 className="text-title-2-medium text-text-primary">Customer directory</h2>
          </div>
          <Counter color="neutral">{filtered.length}</Counter>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2lg bg-background-inner-default px-4 py-12 text-center">
            <RiGroupLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
            <p className="mt-3 text-body-medium text-text-primary">
              {customers.length === 0 ? "No customers yet" : "No customers match your search"}
            </p>
            <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
              {customers.length === 0
                ? "Customers appear here automatically as orders are detected or added."
                : "Try searching with a different name, phone number, or address."}
            </p>
          </div>
        ) : (
          <div className="mt-2 flex flex-col divide-y divide-separator-border">
            {filtered.map((customer) => (
              <button
                key={customer.key}
                type="button"
                onClick={() => setSelectedKey(customer.key)}
                className="grid w-full cursor-pointer grid-cols-1 gap-3 py-4 text-start transition-colors hover:bg-background-secondary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_auto] sm:items-center sm:px-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-body-medium text-text-primary">{customer.name}</span>
                  <span className="mt-0.5 block text-caption-1-regular text-text-tertiary" dir="ltr">
                    {customer.phone}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-body-2-regular text-text-secondary">
                    {customer.latestAddress || "No delivery address on file"}
                  </span>
                  <span className="mt-0.5 block text-caption-2-regular text-text-tertiary">
                    Last order {formatDate(customer.latestOrderAt)}
                  </span>
                </span>
                <span className="flex items-center gap-3 justify-self-start sm:justify-self-end">
                  <span className="text-body-2-medium tabular-nums text-text-secondary">
                    {customer.totalOrders} {customer.totalOrders === 1 ? "order" : "orders"}
                  </span>
                  <OrderStatusChip status={customer.latestOrder.status} />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <Drawer
        isOpen={selectedCustomer !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedKey(null);
        }}
        placement="end"
        size="lg"
      >
        {selectedCustomer && (
          <>
            <DrawerHeader title={selectedCustomer.name} description={selectedCustomer.phone} />
            <DrawerBody className="flex flex-col gap-5">
              <div className="grid gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <RiPhoneLine className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  <div>
                    <p className="text-caption-1-regular text-text-tertiary">Phone</p>
                    <p className="text-body-2-medium text-text-primary" dir="ltr">
                      {selectedCustomer.phone}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <RiShoppingBag3Line className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  <div>
                    <p className="text-caption-1-regular text-text-tertiary">Orders</p>
                    <p className="text-body-2-medium text-text-primary">
                      {selectedCustomer.totalOrders} total · {selectedCustomer.confirmedOrders} confirmed
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <RiMapPin2Line className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                  <div>
                    <p className="text-caption-1-regular text-text-tertiary">Latest delivery address</p>
                    <p className="text-body-2-regular text-text-primary">
                      {selectedCustomer.latestAddress || "No delivery address provided"}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-body-medium text-text-primary">Order history</h3>
                <div className="flex flex-col gap-3">
                  {selectedCustomer.orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-border-button-default bg-background-primary-default p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-caption-1-regular text-text-tertiary">
                          {formatDate(order.receivedAt)}
                        </span>
                        <OrderStatusChip status={order.status} />
                      </div>
                      <p className="mt-2 text-body-2-medium text-text-primary">{order.summary}</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption-1-regular text-text-secondary">
                        {order.items.map((item) => (
                          <span key={item.id}>
                            {item.quantity} × {item.itemName}
                            {item.variant ? ` (${item.variant})` : ""}
                          </span>
                        ))}
                      </div>
                      {order.paymentMethod && (
                        <p className="mt-2 text-caption-2-regular text-text-tertiary">
                          Payment · {order.paymentMethod}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </DrawerBody>
          </>
        )}
      </Drawer>
    </div>
  );
}
