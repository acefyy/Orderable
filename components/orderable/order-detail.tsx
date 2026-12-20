"use client";

import { useState } from "react";
import {
  RiAddLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiFileCopyLine,
  RiSaveLine,
  RiTimeLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { AlertDialog } from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import { toast } from "@/components/base/toast/toast";
import { DrawerBody, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import type { Order, OrderStatus, Product } from "@/lib/types";
import { cx } from "@/utils/cx";

const PAYMENT_OPTIONS = [
  { value: "COD", label: "COD" },
  { value: "EasyPaisa", label: "EasyPaisa" },
  { value: "JazzCash", label: "JazzCash" },
  { value: "Bank Transfer", label: "Bank Transfer" },
  { value: "Card", label: "Card" },
  { value: "none", label: "Not specified" },
] as const;

type EditableItem = {
  id: string;
  productId: string | null;
  itemName: string;
  quantity: string;
  variant: string;
  notes: string;
};

function formatMessageTime(value: string) {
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

export function OrderDetail({
  order,
  products = [],
  isDemo = false,
  onClose,
  onOrderUpdated,
  onOrderDeleted,
}: {
  order: Order;
  products?: Product[];
  isDemo?: boolean;
  onClose: () => void;
  onOrderUpdated?: (order: Order) => void;
  onOrderDeleted?: (orderId: string) => void;
}) {
  const [customerName, setCustomerName] = useState(order.customerName);
  const [customerPhone, setCustomerPhone] = useState(
    order.customerPhone === "Not provided" ? "" : order.customerPhone,
  );
  const [address, setAddress] = useState(order.deliveryAddress ?? "");
  const [paymentMethod, setPaymentMethod] = useState(order.paymentMethod ?? "");
  const [summary, setSummary] = useState(order.summary);
  const [missingInformation, setMissingInformation] = useState<string[]>(order.missingInformation);
  const [newMissingItem, setNewMissingItem] = useState("");
  const [items, setItems] = useState<EditableItem[]>(
    order.items.map((item) => ({
      id: item.id,
      productId: item.productId ?? null,
      itemName: item.itemName,
      quantity: String(item.quantity),
      variant: item.variant ?? "",
      notes: item.notes ?? "",
    })),
  );
  const [rejecting, setRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState(order.rejectionReason ?? "");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const normalizedItems = () =>
    items
      .filter((item) => item.itemName.trim().length > 0)
      .map((item) => ({
        productId: item.productId,
        itemName: item.itemName.trim(),
        quantity: Math.max(1, Number.parseInt(item.quantity, 10) || 1),
        variant: item.variant.trim() || null,
        notes: item.notes.trim() || null,
      }));

  const saveOrder = async (nextStatus?: OrderStatus, reasonOverride?: string | null) => {
    if (isDemo) {
      const updatedOrder: Order = {
        ...order,
        status: nextStatus ?? order.status,
        customerName: customerName.trim() || order.customerName,
        customerPhone: customerPhone.trim() || order.customerPhone,
        deliveryAddress: address.trim() || null,
        paymentMethod: paymentMethod || null,
        summary: summary.trim() || order.summary,
        missingInformation: nextStatus === "confirmed" ? [] : missingInformation,
        rejectionReason: reasonOverride !== undefined ? reasonOverride : order.rejectionReason,
        items: normalizedItems().map((item, idx) => ({
          id: items[idx]?.id ?? `demo-item-${idx}`,
          ...item,
        })),
        updatedAt: new Date().toISOString(),
      };
      onOrderUpdated?.(updatedOrder);
      setRejecting(false);
      toast.success("Order updated (demo)");
      return;
    }
    const actionKey = nextStatus ?? "save";
    setBusyAction(actionKey);
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          customerName: customerName.trim() || order.customerName,
          customerPhone: customerPhone.trim() || undefined,
          deliveryAddress: address.trim() || null,
          paymentMethod: paymentMethod || null,
          summary: summary.trim() || undefined,
          missingInformation,
          rejectionReason: reasonOverride !== undefined ? reasonOverride : undefined,
          items: normalizedItems(),
        }),
      });
      const body = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !body.order) {
        setError(body.error ?? "Could not save order changes.");
        return;
      }

      onOrderUpdated?.(body.order);
      // Mirror server-normalized values (e.g. confirming clears missing info).
      setCustomerName(body.order.customerName);
      setCustomerPhone(
        body.order.customerPhone === "Not provided" ? "" : body.order.customerPhone,
      );
      setAddress(body.order.deliveryAddress ?? "");
      setPaymentMethod(body.order.paymentMethod ?? "");
      setSummary(body.order.summary);
      setMissingInformation(body.order.missingInformation);
      setItems(
        body.order.items.map((item) => ({
          id: item.id,
          productId: item.productId ?? null,
          itemName: item.itemName,
          quantity: String(item.quantity),
          variant: item.variant ?? "",
          notes: item.notes ?? "",
        })),
      );
      setRejecting(false);
      const message =
        nextStatus === "confirmed"
          ? "Order confirmed and saved."
          : nextStatus === "rejected"
            ? "Order marked as rejected."
            : nextStatus === "needs_information"
              ? "Order marked as needing information."
              : "Order changes saved.";
      setFeedback(message);
      toast.success(message);
      window.setTimeout(() => setFeedback(null), 2500);
    } catch {
      setError("Network error while saving order changes.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (isDemo) {
      onOrderDeleted?.(order.id);
      onClose();
      toast.success("Order deleted (demo)");
      return;
    }
    setDeleteError(null);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setDeleteError(body.error ?? "Could not delete this order.");
        throw new Error("Delete failed");
      }
    } catch (err) {
      if (!(err instanceof Error && err.message === "Delete failed")) {
        setDeleteError("Network error while deleting this order.");
      }
      throw err instanceof Error ? err : new Error("Delete failed");
    }
    onOrderDeleted?.(order.id);
    onClose();
  };

  const addMissingItem = () => {
    const value = newMissingItem.trim();
    if (!value) return;
    setMissingInformation((current) =>
      current.some((item) => item.toLowerCase() === value.toLowerCase()) ? current : [...current, value],
    );
    setNewMissingItem("");
  };

  const removeMissingItem = (value: string) => {
    setMissingInformation((current) => current.filter((item) => item !== value));
  };

  const copySuggestion = async () => {
    if (!order.suggestedReply) return;
    await navigator.clipboard.writeText(order.suggestedReply);
    setCopied(true);
    toast.success("Suggested reply copied");
    window.setTimeout(() => setCopied(false), 1800);
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      { id: `new_${Date.now()}`, productId: null, itemName: "", quantity: "1", variant: "", notes: "" },
    ]);
  };

  const selectProductForItem = (itemId: string, productId: string) => {
    if (productId === "custom") {
      setItems((current) =>
        current.map((item) => (item.id === itemId ? { ...item, productId: null } : item)),
      );
      return;
    }
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? {
              ...item,
              productId: product.id,
              itemName: product.name,
              variant: item.variant || product.variants[0] || "",
            }
          : item,
      ),
    );
  };

  const updateItem = (id: string, field: keyof EditableItem, value: string) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const whatsappReplyUrl = buildWhatsAppUrl(customerPhone || order.customerPhone, order.suggestedReply);
  const whatsappChatUrl = buildWhatsAppUrl(customerPhone || order.customerPhone);

  return (
    <>
      <DrawerHeader
        title="Review order"
        description={`Detected from ${order.customerName}'s WhatsApp conversation.`}
      />
      <DrawerBody>
        <div className="flex flex-col gap-6 pb-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <OrderStatusChip status={order.status} />
              <span className="text-caption-1-regular text-text-tertiary">
                {Math.round(order.confidence * 100)}% AI confidence
              </span>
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
                  Open chat
                </ButtonLink>
              )}
              <Button
                size="small"
                variant="ghost"
                iconOnly
                leadingIcon={RiDeleteBinLine}
                aria-label="Delete order"
                onClick={() => setDeleteDialogOpen(true)}
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
            >
              {error}
            </p>
          )}
          {feedback && (
            <p
              role="status"
              className="rounded-xl bg-state-success-base p-3 text-body-2-medium text-state-success-text"
            >
              {feedback}
            </p>
          )}

          {order.status === "rejected" && order.rejectionReason && (
            <div className="flex items-start gap-2 rounded-2lg bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary">
              <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <p className="text-body-2-medium">Rejection reason</p>
                <p className="mt-0.5">{order.rejectionReason}</p>
              </div>
            </div>
          )}

          <section className="flex flex-col gap-3">
            <h3 className="text-title-3-semibold text-text-primary">Customer details</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Customer name" value={customerName} onChange={setCustomerName} />
              <Input
                label="WhatsApp number"
                value={customerPhone}
                onChange={setCustomerPhone}
                placeholder="+92 3XX XXXXXXX"
                inputDir="ltr"
              />
            </div>
            <Input
              label="Delivery address"
              value={address}
              onChange={setAddress}
              placeholder="House, street, area, and city"
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-body-medium text-text-primary">Missing information</span>
              {missingInformation.length === 0 ? (
                <p className="text-body-2-regular text-text-tertiary">Nothing missing.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {missingInformation.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 rounded-full bg-status-yellow-background py-1 ps-2.5 pe-1 text-caption-1-semibold text-status-yellow-text"
                    >
                      {item}
                      <button
                        type="button"
                        aria-label={`Remove missing item ${item}`}
                        onClick={() => removeMissingItem(item)}
                        className="grid size-4 cursor-pointer place-items-center rounded-full hover:bg-background-secondary-hover"
                      >
                        <RiCloseLine className="size-3.5" aria-hidden />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <Input
                  aria-label="Add missing information item"
                  placeholder="e.g. Size or variant"
                  value={newMissingItem}
                  onChange={setNewMissingItem}
                  fieldClassName="flex-1"
                />
                <Button
                  size="small"
                  variant="secondary"
                  leadingIcon={RiAddLine}
                  onClick={addMissingItem}
                >
                  Add
                </Button>
              </div>
            </div>
            <Select
              label="Payment method"
              selectedKey={paymentMethod || "none"}
              onSelectionChange={(key) => setPaymentMethod(key === "none" ? "" : String(key))}
              className="w-full"
              triggerClassName="w-full justify-between"
            >
              {PAYMENT_OPTIONS.map((option) => (
                <SelectItem key={option.value} id={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </Select>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-title-3-semibold text-text-primary">Order items</h3>
              <Button size="xs" variant="secondary" leadingIcon={RiAddLine} onClick={addItem}>
                Add item
              </Button>
            </div>
            {items.length === 0 ? (
              <div className="rounded-2lg border border-dashed border-border-button-default p-4 text-center text-body-2-regular text-text-tertiary">
                No structured line items yet. Click &ldquo;Add item&rdquo; to add one.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 rounded-2lg border border-border-button-default bg-background-secondary-default p-3"
                  >
                    {products.length > 0 && (
                      <Select
                        aria-label="Select product from catalog"
                        selectedKey={item.productId ?? "custom"}
                        onSelectionChange={(key) => selectProductForItem(item.id, String(key))}
                        className="w-full"
                        triggerClassName="w-full justify-between"
                      >
                        <SelectItem key="custom" id="custom">
                          Custom item
                        </SelectItem>
                        {products.map((product) => (
                          <SelectItem key={product.id} id={product.id}>
                            {product.name}
                          </SelectItem>
                        ))}
                      </Select>
                    )}
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_72px_minmax(0,1fr)_auto]">
                      <Input
                        aria-label="Item name"
                        placeholder="Item name"
                        value={item.itemName}
                        onChange={(value) => updateItem(item.id, "itemName", value)}
                      />
                      <Input
                        aria-label="Quantity"
                        type="number"
                        inputMode="numeric"
                        value={item.quantity}
                        onChange={(value) => updateItem(item.id, "quantity", value)}
                      />
                      <Input
                        aria-label="Variant or size"
                        placeholder="Size / color"
                        value={item.variant}
                        onChange={(value) => updateItem(item.id, "variant", value)}
                      />
                      <Button
                        size="small"
                        variant="ghost"
                        iconOnly
                        leadingIcon={RiDeleteBinLine}
                        aria-label="Remove item"
                        onClick={() => removeItem(item.id)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Input
              label="Order summary"
              value={summary}
              onChange={setSummary}
              placeholder="Short summary of what the customer wants"
            />
          </section>

          {(missingInformation.length > 0 || order.suggestedReply) && (
            <section className="rounded-2lg border border-border-button-default bg-background-secondary-default p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-title-3-semibold text-text-primary">
                    {missingInformation.length > 0 ? "Information needed" : "Suggested reply"}
                  </h3>
                  {missingInformation.length > 0 && (
                    <p className="mt-1 text-body-2-regular text-text-secondary">
                      Missing: {missingInformation.join(", ")}
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-accent-50 px-2 py-1 text-caption-1-semibold text-accent-700">
                  Seller sends manually
                </span>
              </div>
              {order.suggestedReply && (
                <>
                  <div className="mt-3 rounded-xl bg-background-primary-default p-3">
                    <p className="text-body-regular text-text-primary" dir="auto">
                      {order.suggestedReply}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      size="small"
                      variant="secondary"
                      leadingIcon={copied ? RiCheckLine : RiFileCopyLine}
                      onClick={copySuggestion}
                    >
                      {copied ? "Copied reply" : "Copy suggested reply"}
                    </Button>
                    {whatsappReplyUrl && (
                      <ButtonLink
                        href={whatsappReplyUrl}
                        target="_blank"
                        rel="noreferrer"
                        size="small"
                        variant="ghost"
                        leadingIcon={RiWhatsappLine}
                        trailingIcon={RiExternalLinkLine}
                      >
                        Open in WhatsApp
                      </ButtonLink>
                    )}
                  </div>
                </>
              )}
            </section>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-title-3-semibold text-text-primary">Original messages</h3>
              <span className="text-caption-1-regular text-text-tertiary">Always preserved</span>
            </div>
            {order.messages.length === 0 ? (
              <p className="rounded-2lg bg-background-secondary-default p-3 text-body-2-regular text-text-tertiary">
                This order was added manually without linked WhatsApp messages.
              </p>
            ) : (
              <div className="flex flex-col gap-2 rounded-2lg bg-background-secondary-default p-3">
                {order.messages.map((message) => (
                  <div
                    key={message.id}
                    className={cx(
                      "rounded-xl p-3",
                      message.direction === "outgoing"
                        ? "ms-6 bg-accent-50"
                        : "me-6 bg-background-primary-default",
                    )}
                  >
                    <p className="text-body-regular text-text-primary" dir="auto">
                      {message.content}
                    </p>
                    <p className="mt-1 text-caption-2-regular text-text-tertiary">
                      {formatMessageTime(message.timestamp)} ·{" "}
                      {message.direction === "incoming" ? "Customer" : "You"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {order.events.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-title-3-semibold text-text-primary">Activity log</h3>
              <div className="flex flex-col gap-2 rounded-2lg border border-border-button-default p-3">
                {order.events.map((ev) => (
                  <div key={ev.id} className="flex items-start justify-between gap-3 text-body-2-regular">
                    <span className="flex items-center gap-2 text-text-secondary">
                      <RiTimeLine className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
                      {ev.description}
                    </span>
                    <span className="shrink-0 text-caption-2-regular text-text-tertiary">
                      {formatMessageTime(ev.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {rejecting && (
            <section className="flex flex-col gap-3 rounded-2lg border border-border-error-default bg-background-tertiary-error p-4">
              <Input
                label="Rejection reason (optional)"
                placeholder="e.g. Price inquiry only, out of stock, customer cancelled"
                value={rejectionReason}
                onChange={setRejectionReason}
              />
              <div className="flex items-center justify-end gap-2">
                <Button size="small" variant="secondary" onClick={() => setRejecting(false)}>
                  Cancel
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  disabled={busyAction !== null}
                  onClick={() => void saveOrder("rejected", rejectionReason)}
                >
                  {busyAction === "rejected" ? "Rejecting…" : "Confirm rejection"}
                </Button>
              </div>
            </section>
          )}
        </div>
      </DrawerBody>
      <DrawerFooter>
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {order.status !== "rejected" && (
              <Button
                variant="secondary"
                leadingIcon={RiCloseLine}
                disabled={busyAction !== null}
                onClick={() => setRejecting((prev) => !prev)}
              >
                Reject
              </Button>
            )}
            {order.status !== "needs_information" && order.status !== "confirmed" && (
              <Button
                variant="ghost"
                disabled={busyAction !== null}
                onClick={() => void saveOrder("needs_information")}
              >
                Needs info
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              leadingIcon={RiSaveLine}
              disabled={busyAction !== null}
              onClick={() => void saveOrder()}
            >
              {busyAction === "save" ? "Saving…" : "Save changes"}
            </Button>
            <Button
              leadingIcon={RiCheckLine}
              disabled={busyAction !== null}
              onClick={() => void saveOrder("confirmed")}
            >
              {busyAction === "confirmed"
                ? "Confirming…"
                : order.status === "confirmed"
                  ? "Update confirmed"
                  : "Confirm order"}
            </Button>
          </div>
        </div>
      </DrawerFooter>

      <AlertDialog
        isOpen={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) setDeleteError(null);
        }}
        title="Delete this order?"
        description="This permanently removes the order and its line items from your inbox. Original WhatsApp messages stay safe on your phone."
        confirmLabel="Delete order"
        pendingLabel="Deleting…"
        onConfirm={handleDelete}
      >
        {deleteError && (
          <p
            role="alert"
            className="rounded-xl bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary"
          >
            {deleteError}
          </p>
        )}
      </AlertDialog>
    </>
  );
}
