"use client";

import { useState } from "react";
import { RiCheckLine, RiCloseLine, RiFileCopyLine, RiSaveLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { DrawerBody, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import type { Order } from "@/lib/types";
import { cx } from "@/utils/cx";

function formatMessageTime(value: string) {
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

export function OrderDetail({ order, onClose }: { order: Order; onClose: () => void }) {
  const [customerName, setCustomerName] = useState(order.customerName);
  const [address, setAddress] = useState(order.deliveryAddress ?? "");
  const [saved, setSaved] = useState(false);

  const markSaved = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const copySuggestion = async () => {
    if (order.suggestedReply) await navigator.clipboard.writeText(order.suggestedReply);
  };

  return (
    <>
      <DrawerHeader
        title="Review order"
        description={`Detected from ${order.customerName}'s WhatsApp conversation.`}
      />
      <DrawerBody>
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-3">
            <StatusPill status={order.status} />
            <span className="text-body-2-regular text-text-secondary">
              {Math.round(order.confidence * 100)}% AI confidence
            </span>
          </div>

          <section className="flex flex-col gap-3">
            <h3 className="text-title-3-semibold text-text-primary">Customer details</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Customer name" value={customerName} onChange={setCustomerName} />
              <Input label="WhatsApp number" value={order.customerPhone} isReadOnly inputDir="ltr" />
            </div>
            <Input
              label="Delivery address"
              value={address}
              onChange={setAddress}
              placeholder="Add the complete delivery address"
            />
            <Input label="Payment method" value={order.paymentMethod ?? "Not specified"} isReadOnly />
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-title-3-semibold text-text-primary">Order items</h3>
            <div className="overflow-hidden rounded-2lg border border-border-button-default">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 border-b border-separator-border p-3 last:border-b-0"
                >
                  <span className="text-body-medium text-text-primary">{item.itemName}</span>
                  <span className="text-body-2-regular text-text-secondary">
                    {item.quantity} · {item.variant ?? "No variant"}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-body-2-regular text-text-secondary">{order.summary}</p>
          </section>

          {order.missingInformation.length > 0 && order.suggestedReply && (
            <section className="rounded-2lg border border-border-button-default bg-background-secondary-default p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-title-3-semibold text-text-primary">Information needed</h3>
                  <p className="mt-1 text-body-2-regular text-text-secondary">
                    Missing: {order.missingInformation.join(", ")}
                  </p>
                </div>
                <span className="rounded-full bg-accent-50 px-2 py-1 text-caption-1-semibold text-accent-700">
                  Seller sends manually
                </span>
              </div>
              <div className="mt-3 rounded-xl bg-background-primary-default p-3">
                <p className="text-body-regular text-text-primary">{order.suggestedReply}</p>
              </div>
              <Button
                className="mt-3"
                size="small"
                variant="secondary"
                leadingIcon={RiFileCopyLine}
                onClick={copySuggestion}
              >
                Copy suggested reply
              </Button>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-title-3-semibold text-text-primary">Original messages</h3>
              <span className="text-caption-1-regular text-text-tertiary">Always preserved</span>
            </div>
            <div className="flex flex-col gap-2 rounded-2lg bg-background-secondary-default p-3">
              {order.messages.map((message) => (
                <div key={message.id} className="rounded-xl bg-background-primary-default p-3">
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
          </section>
        </div>
      </DrawerBody>
      <DrawerFooter>
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button variant="secondary" leadingIcon={RiCloseLine} onClick={onClose}>
            Reject
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" leadingIcon={RiSaveLine} onClick={markSaved}>
              {saved ? "Saved" : "Save changes"}
            </Button>
            <Button leadingIcon={RiCheckLine} onClick={markSaved}>
              Confirm order
            </Button>
          </div>
        </div>
      </DrawerFooter>
    </>
  );
}
