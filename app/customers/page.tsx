import { getOrders } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { CustomersClient } from "@/components/orderable/customers-client";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const session = await requirePageSession();
  const orders = await getOrders(session.user.id);

  return <CustomersClient initialOrders={orders} />;
}
