import type { Metadata } from "next";
import { CustomersClient } from "@/components/orderable/customers-client";
import { DEMO_ORDERS } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Customers · Orderable demo",
  description: "Browse sample customers in the Orderable demo workspace.",
};

export default function DemoCustomersPage() {
  return <CustomersClient initialOrders={DEMO_ORDERS} />;
}
