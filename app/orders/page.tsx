import { getOrders, getProducts } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { OrdersClient } from "@/components/orderable/orders-client";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await requirePageSession();
  const [orders, products] = await Promise.all([
    getOrders(session.user.id),
    getProducts(session.user.id),
  ]);

  return <OrdersClient initialOrders={orders} initialProducts={products} />;
}
