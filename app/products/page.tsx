import { getOrders, getProductsWithStats } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { ProductsClient } from "@/components/orderable/products-client";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const session = await requirePageSession();
  const [products, orders] = await Promise.all([
    getProductsWithStats(session.user.id),
    getOrders(session.user.id),
  ]);

  return <ProductsClient initialProducts={products} initialOrders={orders} />;
}
