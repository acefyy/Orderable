import { getDashboardData } from "@/lib/data";
import { OverviewClient } from "@/components/orderable/overview-client";

export default async function OverviewPage() {
  const { stats, orders, activities } = await getDashboardData();
  return <OverviewClient stats={stats} orders={orders} activities={activities} />;
}
