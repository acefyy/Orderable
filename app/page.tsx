import { getDashboardData } from "@/lib/data";
import { requirePageSession } from "@/lib/session";
import { OverviewClient } from "@/components/orderable/overview-client";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const session = await requirePageSession();
  const data = await getDashboardData(session.user.id);

  return <OverviewClient initialData={data} sellerName={session.user.name} />;
}
