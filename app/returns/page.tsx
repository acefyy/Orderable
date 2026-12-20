import { getOrders, getProducts, getReturns } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { ReturnsClient } from "@/components/orderable/returns-client";

export const dynamic = "force-dynamic";

export default async function ReturnsPage() {
  const session = await requirePageSession();
  const [returns, orders, products] = await Promise.all([
    getReturns(session.user.id),
    getOrders(session.user.id),
    getProducts(session.user.id),
  ]);

  return (
    <ReturnsClient
      initialReturns={returns}
      initialOrders={orders}
      initialProducts={products}
    />
  );
}
