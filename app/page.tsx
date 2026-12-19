import { LandingHero } from "@/components/orderable/landing-hero";
import { OverviewClient } from "@/components/orderable/overview-client";
import { getDashboardData } from "@/lib/data";
import { isWebAppConfigured } from "@/lib/env";
import { getServerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const configured = isWebAppConfigured();
  const session = configured ? await getServerSession() : null;

  if (!session) {
    return <LandingHero isConfigured={configured} />;
  }

  const data = await getDashboardData(session.user.id);
  return <OverviewClient initialData={data} sellerName={session.user.name} />;
}
