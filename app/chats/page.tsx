import { getOrders, getProducts } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { ChatsClient } from "@/components/orderable/chats-client";

export const dynamic = "force-dynamic";

export default async function ChatsPage() {
  const session = await requirePageSession();
  const [orders, products] = await Promise.all([
    getOrders(session.user.id),
    getProducts(session.user.id),
  ]);

  return <ChatsClient initialOrders={orders} initialProducts={products} />;
}
