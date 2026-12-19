"use client";

import { useCallback, useEffect, useState } from "react";
import { RiAddLine, RiDownloadLine, RiRefreshLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import { Input } from "@/components/base/input/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { DataTable, type StatusFilter } from "@/components/application/data-table/data-table";
import { OrderDetail } from "@/components/orderable/order-detail";
import type { Order, OrderStatus } from "@/lib/types";
import { cx } from "@/utils/cx";

const MANUAL_PAYMENT_OPTIONS = ["COD", "EasyPaisa", "JazzCash", "Bank Transfer", "Card"] as const;

export function OrdersClient({ initialOrders }: { initialOrders: Order[] }) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [selected, setSelected] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Manual order form state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("COD");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [variant, setVariant] = useState("");

  const refreshOrders = useCallback(async (silent = false) => {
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
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshOrders(true);
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [refreshOrders]);

  const handleOrderUpdated = (updated: Order) => {
    setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setSelected(updated);
  };

  const handleOrderDeleted = (orderId: string) => {
    setOrders((current) => current.filter((item) => item.id !== orderId));
    setSelected(null);
  };

  const handleBulkUpdate = async (orderIds: string[], status: OrderStatus, rejectionReason?: string) => {
    setBulkBusy(true);
    try {
      const response = await fetch("/api/orders/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderIds, status, rejectionReason }),
      });
      if (response.ok) {
        await refreshOrders(true);
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreateOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryAddress: deliveryAddress.trim() || null,
          paymentMethod: paymentMethod || null,
          items: [
            {
              itemName: itemName.trim(),
              quantity: Math.max(1, Number.parseInt(quantity, 10) || 1),
              variant: variant.trim() || null,
            },
          ],
        }),
      });
      const body = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !body.order) {
        setCreateError(body.error ?? "Could not create order.");
        return;
      }

      setOrders((current) => [body.order!, ...current]);
      setCustomerName("");
      setCustomerPhone("");
      setDeliveryAddress("");
      setItemName("");
      setQuantity("1");
      setVariant("");
      setCreateOpen(false);
      setSelected(body.order);
    } catch {
      setCreateError("Network error while creating order.");
    } finally {
      setCreating(false);
    }
  };

  const exportUrl =
    statusFilter === "all"
      ? "/api/orders/export"
      : `/api/orders/export?status=${encodeURIComponent(statusFilter)}`;

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-caption-1-semibold uppercase tracking-wide text-accent-600">Order inbox</p>
          <h1 className="mt-2 text-title-1-medium text-text-primary">Orders</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Review what Orderable found in your WhatsApp conversations, edit details, and make the final call.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            leadingIcon={RiRefreshLine}
            disabled={refreshing}
            onClick={() => void refreshOrders()}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
          <ButtonLink href={exportUrl} variant="secondary" leadingIcon={RiDownloadLine}>
            Export CSV
          </ButtonLink>
          <Button leadingIcon={RiAddLine} onClick={() => setCreateOpen(true)}>
            Add order
          </Button>
        </div>
      </header>

      <DataTable
        orders={orders}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onReview={setSelected}
        onBulkUpdate={handleBulkUpdate}
        bulkBusy={bulkBusy}
      />

      {selected && (
        <Drawer isOpen onOpenChange={(open) => !open && setSelected(null)} placement="end" size="lg">
          <OrderDetail
            key={selected.id}
            order={selected}
            onClose={() => setSelected(null)}
            onOrderUpdated={handleOrderUpdated}
            onOrderDeleted={handleOrderDeleted}
          />
        </Drawer>
      )}

      <Modal isOpen={createOpen} onOpenChange={setCreateOpen} size="md">
        <form onSubmit={handleCreateOrder}>
          <ModalHeader
            title="Add manual order"
            description="Record a phone or walk-in order alongside your WhatsApp inbox."
          />
          <ModalBody>
            <div className="flex flex-col gap-4 py-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Customer name"
                  placeholder="Ayesha Khan"
                  value={customerName}
                  onChange={setCustomerName}
                  isRequired
                />
                <Input
                  label="Phone number"
                  placeholder="+92 300 1234567"
                  value={customerPhone}
                  onChange={setCustomerPhone}
                  inputDir="ltr"
                  isRequired
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_84px_minmax(0,1fr)]">
                <Input
                  label="Item"
                  placeholder="Black lawn suit"
                  value={itemName}
                  onChange={setItemName}
                  isRequired
                />
                <Input
                  label="Qty"
                  type="number"
                  inputMode="numeric"
                  value={quantity}
                  onChange={setQuantity}
                  isRequired
                />
                <Input
                  label="Size / variant"
                  placeholder="Medium"
                  value={variant}
                  onChange={setVariant}
                />
              </div>
              <Input
                label="Delivery address"
                placeholder="House, street, area, city"
                value={deliveryAddress}
                onChange={setDeliveryAddress}
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-body-medium text-text-primary">Payment method</span>
                <div className="flex flex-wrap gap-1.5">
                  {MANUAL_PAYMENT_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setPaymentMethod(option)}
                      className={cx(
                        "cursor-pointer rounded-lg border px-2.5 py-1.5 text-caption-1-semibold transition-colors",
                        paymentMethod === option
                          ? "border-accent-500 bg-accent-50 text-accent-700"
                          : "border-border-button-default bg-background-primary-default text-text-secondary hover:bg-background-secondary-hover",
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
              {createError && (
                <p
                  role="alert"
                  className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
                >
                  {createError}
                </p>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating…" : "Create order"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
