import type { Metadata } from "next";
import { OverviewClient } from "@/components/orderable/overview-client";
import { getDemoDashboardData } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Orderable workspace · sample orders",
  description: "Explore a read-only Orderable workspace with fictional sample orders.",
};

export default function DemoPage() {
  const data = getDemoDashboardData();
  return <OverviewClient initialData={data} sellerName="Sana" isDemo />;
}
