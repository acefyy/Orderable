import type { Metadata } from "next";
import { DemoWorkspace } from "@/components/orderable/demo-workspace";
import type { DemoView } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Orderable workspace · sample orders",
  description: "Explore a read-only Orderable workspace with fictional sample orders.",
};

type DemoPageProps = {
  searchParams: Promise<{ view?: string | string[] }>;
};

const DEMO_VIEWS: DemoView[] = ["overview", "orders", "whatsapp"];

export default async function DemoPage({ searchParams }: DemoPageProps) {
  const { view: requestedView } = await searchParams;
  const view = typeof requestedView === "string" && DEMO_VIEWS.includes(requestedView as DemoView)
    ? requestedView as DemoView
    : "overview";

  return <DemoWorkspace view={view} />;
}
