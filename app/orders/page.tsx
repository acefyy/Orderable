import { getOrders } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { OrdersClient } from "@/components/orderable/orders-client";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await requirePageSession();
  const orders = await getOrders(session.user.id);

  return <OrdersClient initialOrders={orders} />;
}
