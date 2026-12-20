import type { Metadata } from "next";
import { ProductsClient } from "@/components/orderable/products-client";
import { DEMO_ORDERS, getDemoProductsWithStats } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Products · Orderable demo",
  description: "Browse sample products and stats in the Orderable demo workspace.",
};

export default function DemoProductsPage() {
  return (
    <ProductsClient
      initialProducts={getDemoProductsWithStats()}
      initialOrders={DEMO_ORDERS}
      isDemo
    />
  );
}
