import type { Metadata } from "next";
import { OrdersClient } from "@/components/orderable/orders-client";
import { DEMO_ORDERS, DEMO_PRODUCTS } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Orders · Orderable demo",
  description: "Browse sample customer orders in the Orderable demo workspace.",
};

export default function DemoOrdersPage() {
  return <OrdersClient initialOrders={DEMO_ORDERS} initialProducts={DEMO_PRODUCTS} isDemo />;
}
