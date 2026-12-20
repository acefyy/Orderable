import type { Metadata } from "next";
import { ChatsClient } from "@/components/orderable/chats-client";
import { DEMO_ORDERS, DEMO_PRODUCTS } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Chats · Orderable demo",
  description: "Browse sample customer conversations in the Orderable demo workspace.",
};

export default function DemoChatsPage() {
  return <ChatsClient initialOrders={DEMO_ORDERS} initialProducts={DEMO_PRODUCTS} isDemo />;
}
