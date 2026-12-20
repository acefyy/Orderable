import { DEMO_ORDERS, DEMO_PRODUCTS, DEMO_RETURNS } from "@/lib/demo-data";
import { ReturnsClient } from "@/components/orderable/returns-client";

export default function DemoReturnsPage() {
  return (
    <ReturnsClient
      initialReturns={DEMO_RETURNS}
      initialOrders={DEMO_ORDERS}
      initialProducts={DEMO_PRODUCTS}
      isDemo
    />
  );
}
