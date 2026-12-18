"use client";

import { useState } from "react";
import { Drawer } from "@/components/base/drawer/drawer";
import { DataTable } from "@/components/application/data-table/data-table";
import { OrderDetail } from "@/components/orderable/order-detail";
import type { Order } from "@/lib/types";

export function OrdersClient({ orders }: { orders: Order[] }) {
  const [selected, setSelected] = useState<Order | null>(null);

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-caption-1-semibold uppercase tracking-wide text-accent-600">Order inbox</p>
          <h1 className="mt-2 text-title-1-medium text-text-primary">Orders</h1>
          <p className="mt-1 max-w-xl text-body-regular text-text-secondary">
            Review what Orderable found in your WhatsApp conversations, then make the final call.
          </p>
        </div>
        <p className="text-body-2-regular text-text-tertiary">{orders.length} orders in this workspace</p>
      </header>
      <DataTable orders={orders} onReview={setSelected} />
      {selected && (
        <Drawer isOpen onOpenChange={(open) => !open && setSelected(null)} placement="end" size="lg">
          <OrderDetail order={selected} onClose={() => setSelected(null)} />
        </Drawer>
      )}
    </div>
  );
}
