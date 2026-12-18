import { getOrders } from "@/lib/data";
import { OrdersClient } from "@/components/orderable/orders-client";

export default async function OrdersPage() {
  const { orders } = await getOrders();
  return <OrdersClient orders={orders} />;
}
