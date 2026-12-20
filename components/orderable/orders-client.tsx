"use client";

import { useCallback, useEffect, useState } from "react";
import { RiAddLine, RiChat3Line, RiDownloadLine, RiRefreshLine, RiTableLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import { Input } from "@/components/base/input/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { toast } from "@/components/base/toast/toast";
import { DataTable, type StatusFilter } from "@/components/application/data-table/data-table";
import { OrderChatDrawer } from "@/components/orderable/order-chat-drawer";
import { OrderDetail } from "@/components/orderable/order-detail";
import { OrdersChatThreads } from "@/components/orderable/orders-chat-threads";
import { PageBreadcrumb } from "@/components/orderable/page-breadcrumb";
import type { Order, OrderStatus, Product } from "@/lib/types";

const MANUAL_PAYMENT_OPTIONS = ["COD", "EasyPaisa", "JazzCash", "Bank Transfer", "Card"] as const;

export function OrdersClient({
  initialOrders,
  initialProducts = [],
  isDemo = false,
}: {
  initialOrders: Order[];
  initialProducts?: Product[];
  isDemo?: boolean;
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [products] = useState<Product[]>(initialProducts);
  const [selected, setSelected] = useState<Order | null>(null);
  const [chatOrder, setChatOrder] = useState<Order | null>(null);
  const [viewMode, setViewMode] = useState<"orders" | "chats">("orders");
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
  const [selectedProductId, setSelectedProductId] = useState<string>("custom");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [variant, setVariant] = useState("");

  const activeProducts = products.filter((p) => p.isActive);
  const selectedProduct = activeProducts.find((p) => p.id === selectedProductId) ?? null;

  const refreshOrders = useCallback(async (silent = false) => {
    if (isDemo) {
      if (!silent) toast.success("Demo workspace", { description: "Sample orders are up to date." });
      return;
    }
    if (!silent) setRefreshing(true);
    try {
      const response = await fetch("/api/orders", { cache: "no-store" });
      if (response.ok) {
        const body = (await response.json()) as { orders: Order[] };
        setOrders(body.orders);
        setSelected((current) =>
          current ? (body.orders.find((o) => o.id === current.id) ?? null) : null,
        );
        setChatOrder((current) =>
          current ? (body.orders.find((o) => o.id === current.id) ?? null) : null,
        );
      }
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) return;
    const interval = window.setInterval(() => {
      void refreshOrders(true);
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [isDemo, refreshOrders]);

  const handleOrderUpdated = (updated: Order) => {
    setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setSelected((current) => (current?.id === updated.id ? updated : current));
    setChatOrder((current) => (current?.id === updated.id ? updated : current));
  };

  const handleOrderDeleted = (orderId: string) => {
    setOrders((current) => current.filter((item) => item.id !== orderId));
    setSelected((current) => (current?.id === orderId ? null : current));
    setChatOrder((current) => (current?.id === orderId ? null : current));
  };

  const handleBulkUpdate = async (orderIds: string[], status: OrderStatus, rejectionReason?: string) => {
    const idSet = new Set(orderIds);
    if (isDemo) {
      const now = new Date().toISOString();
      const applyBulk = (item: Order): Order =>
        idSet.has(item.id)
          ? {
              ...item,
              status,
              confirmedAt: status === "confirmed" ? (item.confirmedAt ?? now) : null,
              rejectedAt: status === "rejected" ? (item.rejectedAt ?? now) : null,
              rejectionReason: status === "rejected" ? (rejectionReason ?? item.rejectionReason) : null,
              missingInformation: status === "confirmed" ? [] : item.missingInformation,
              updatedAt: now,
            }
          : item;
      setOrders((current) => current.map(applyBulk));
      setSelected((current) => (current && idSet.has(current.id) ? applyBulk(current) : current));
      setChatOrder((current) => (current && idSet.has(current.id) ? applyBulk(current) : current));
      toast.success(`Updated ${orderIds.length} ${orderIds.length === 1 ? "order" : "orders"} (demo)`);
      return;
    }
    setBulkBusy(true);
    try {
      const response = await fetch("/api/orders/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderIds, status, rejectionReason }),
      });
      if (response.ok) {
        await refreshOrders(true);
        toast.success(`Updated ${orderIds.length} ${orderIds.length === 1 ? "order" : "orders"}`);
      } else {
        toast.error("Could not update selected orders");
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreateOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !itemName.trim()) {
      setCreateError("Please fill in customer name, phone, and at least one item.");
      return;
    }
    if (isDemo) {
      const qty = Math.max(1, Number.parseInt(quantity, 10) || 1);
      const now = new Date().toISOString();
      const demoOrder: Order = {
        id: `demo-ord-${Date.now()}`,
        conversationId: `demo-chat-${Date.now()}`,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        summary: `${qty} ${itemName.trim()}${deliveryAddress.trim() ? ` · delivery to ${deliveryAddress.trim()}` : ""}`,
        status: deliveryAddress.trim() ? "pending" : "needs_information",
        paymentMethod: paymentMethod || null,
        confidence: 1,
        receivedAt: now,
        createdAt: now,
        updatedAt: now,
        confirmedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        deliveryAddress: deliveryAddress.trim() || null,
        missingInformation: deliveryAddress.trim() ? [] : ["Delivery address"],
        suggestedReply: null,
        items: [{ id: `demo-item-${Date.now()}`, productId: selectedProduct?.id ?? null, itemName: itemName.trim(), quantity: qty, variant: variant.trim() || null, notes: null }],
        messages: [],
        events: [{ id: `demo-event-${Date.now()}`, eventType: "created", description: "Manual order created in demo", createdAt: now }],
      };
      setOrders((current) => [demoOrder, ...current]);
      setCustomerName("");
      setCustomerPhone("");
      setDeliveryAddress("");
      setSelectedProductId("custom");
      setItemName("");
      setQuantity("1");
      setVariant("");
      setCreateOpen(false);
      setSelected(demoOrder);
      toast.success("Sample order added (demo)");
      return;
    }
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
              productId: selectedProduct?.id ?? null,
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
      setSelectedProductId("custom");
      setItemName("");
      setQuantity("1");
      setVariant("");
      setCreateOpen(false);
      setSelected(body.order);
      toast.success("Manual order created");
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
      <PageBreadcrumb current="Orders" />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-title-1-medium text-text-primary">Orders</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Review orders detected in WhatsApp, edit details, and confirm or reject.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            aria-label="Orders view mode"
            selectedKeys={[viewMode]}
            onSelectionChange={(keys) => {
              const next = [...keys][0];
              if (next) setViewMode(String(next) as "orders" | "chats");
            }}
          >
            <SegmentedControlItem id="orders">
              <span className="inline-flex items-center gap-1.5">
                <RiTableLine className="size-4" aria-hidden />
                Orders
              </span>
            </SegmentedControlItem>
            <SegmentedControlItem id="chats">
              <span className="inline-flex items-center gap-1.5">
                <RiChat3Line className="size-4" aria-hidden />
                Chats
              </span>
            </SegmentedControlItem>
          </SegmentedControl>
          <Button
            variant="secondary"
            leadingIcon={RiRefreshLine}
            disabled={refreshing}
            onClick={() => void refreshOrders()}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
          {!isDemo && (
            <ButtonLink href={exportUrl} download variant="secondary" leadingIcon={RiDownloadLine}>
              Export CSV
            </ButtonLink>
          )}
          <Button
            leadingIcon={RiAddLine}
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          >
            Add order
          </Button>
        </div>
      </header>

      {viewMode === "orders" ? (
        <DataTable
          orders={orders}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onReview={setSelected}
          onOpenChat={setChatOrder}
          onBulkUpdate={handleBulkUpdate}
          bulkBusy={bulkBusy}
        />
      ) : (
        <OrdersChatThreads
          orders={orders}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onReviewOrder={setSelected}
        />
      )}

      {selected && (
        <Drawer isOpen onOpenChange={(open) => !open && setSelected(null)} placement="end" size="lg">
          <OrderDetail
            key={selected.id}
            order={selected}
            products={activeProducts}
            isDemo={isDemo}
            onClose={() => setSelected(null)}
            onOrderUpdated={handleOrderUpdated}
            onOrderDeleted={handleOrderDeleted}
            onOpenChat={(order) => {
              setSelected(null);
              setChatOrder(order);
            }}
          />
        </Drawer>
      )}

      {chatOrder && (
        <Drawer isOpen onOpenChange={(open) => !open && setChatOrder(null)} placement="end" size="lg">
          <OrderChatDrawer
            key={chatOrder.id}
            order={chatOrder}
            onReviewOrder={(order) => {
              setChatOrder(null);
              setSelected(order);
            }}
          />
        </Drawer>
      )}

      <Modal
        isOpen={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setCreateError(null);
        }}
        size="md"
      >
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
              {activeProducts.length > 0 && (
                <Select
                  label="Select from catalog"
                  selectedKey={selectedProductId}
                  onSelectionChange={(key) => {
                    const nextId = String(key);
                    setSelectedProductId(nextId);
                    if (nextId === "custom") {
                      setItemName("");
                      setVariant("");
                    } else {
                      const prod = activeProducts.find((p) => p.id === nextId);
                      if (prod) {
                        setItemName(prod.name);
                        setVariant(prod.variants[0] ?? "");
                      }
                    }
                  }}
                  className="w-full"
                  triggerClassName="w-full justify-between"
                >
                  <SelectItem key="custom" id="custom">
                    Custom item
                  </SelectItem>
                  {activeProducts.map((product) => (
                    <SelectItem key={product.id} id={product.id}>
                      {product.name}
                      {product.price !== null ? ` · PKR ${product.price}` : ""}
                    </SelectItem>
                  ))}
                </Select>
              )}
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
              <Select
                label="Payment method"
                selectedKey={paymentMethod}
                onSelectionChange={(key) => setPaymentMethod(String(key))}
                className="w-full"
                triggerClassName="w-full justify-between"
              >
                {MANUAL_PAYMENT_OPTIONS.map((option) => (
                  <SelectItem key={option} id={option}>
                    {option}
                  </SelectItem>
                ))}
              </Select>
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
