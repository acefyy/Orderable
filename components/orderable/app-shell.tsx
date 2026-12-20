"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  RiArrowGoBackLine,
  RiBox3Line,
  RiChat3Line,
  RiDashboardLine,
  RiFileList3Line,
  RiGroupLine,
  RiMenuLine,
} from "@remixicon/react";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import {
  DashboardSidebar,
  type DashboardNavItem,
} from "@/components/application/dashboard/dashboard-sidebar";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { DEMO_STATS } from "@/lib/demo-data";
import type { SellerUser } from "@/lib/types";

export function AppShell({
  children,
  user,
  pendingCount = 0,
}: {
  children: React.ReactNode;
  user: SellerUser | null;
  pendingCount?: number;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const isDemo = pathname.startsWith("/demo");
  const segments = pathname.split("/").filter(Boolean);
  const selected = isDemo ? (segments[1] ?? "overview") : (segments[0] ?? "overview");

  if (
    pathname.startsWith("/setup") ||
    pathname.startsWith("/connect") ||
    pathname.startsWith("/privacy") ||
    (!user && pathname === "/")
  ) {
    return <>{children}</>;
  }

  const basePrefix = isDemo ? "/demo" : "";
  const effectiveUser: SellerUser | null = isDemo
    ? { id: "demo", name: "Sample Boutique" }
    : user;
  const effectivePending = isDemo ? DEMO_STATS.pending : pendingCount;

  const navItems: DashboardNavItem[] = [
    { key: "overview", label: "Overview", icon: RiDashboardLine, href: basePrefix || "/" },
    {
      key: "orders",
      label: "Orders",
      icon: RiFileList3Line,
      href: `${basePrefix}/orders`,
      badge: effectivePending > 0 ? String(effectivePending) : undefined,
    },
    { key: "chats", label: "Chats", icon: RiChat3Line, href: `${basePrefix}/chats` },
    { key: "customers", label: "Customers", icon: RiGroupLine, href: `${basePrefix}/customers` },
    { key: "products", label: "Products", icon: RiBox3Line, href: `${basePrefix}/products` },
    { key: "returns", label: "Returns", icon: RiArrowGoBackLine, href: `${basePrefix}/returns` },
  ];

  const handleSignOut = async () => {
    if (isDemo) {
      router.push("/");
      return;
    }
    setSigningOut(true);
    try {
      await fetch("/api/qr/sign-out", { method: "POST" });
    } finally {
      setSigningOut(false);
      router.replace("/setup");
      router.refresh();
    }
  };

  const mobileLogo = <BrandLockup className="px-0" />;

  return (
    <div className="min-h-dvh bg-background-full">
      {isDemo && (
        <div
          role="status"
          className="w-full border-b border-separator-border bg-status-blue-background px-4 py-2.5 lg:px-6"
        >
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
            <p className="text-body-2-medium text-status-blue-text">
              You’re viewing a demo workspace with sample orders and products.
            </p>
            <ButtonLink href="/" variant="secondary" size="xs">
              Exit
            </ButtonLink>
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-[1600px] gap-4 p-3 lg:gap-6 lg:p-6">
        <div className="sticky top-6 hidden h-[calc(100dvh-3rem)] shrink-0 self-start lg:flex">
          <DashboardSidebar
            logo={(collapsed) => <BrandLockup collapsed={collapsed} className="px-0" />}
            items={navItems}
            selected={selected}
            user={effectiveUser}
            onSignOut={handleSignOut}
            signingOut={signingOut}
            className="h-full"
          />
        </div>
        <main className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-end lg:hidden">
            <Button
              iconOnly
              variant="secondary"
              leadingIcon={RiMenuLine}
              aria-label="Open navigation"
              onClick={() => setMenuOpen(true)}
            />
            <Drawer placement="start" size="sm" isOpen={menuOpen} onOpenChange={setMenuOpen}>
              <DrawerHeader title="Navigation" />
              <DrawerBody className="p-0">
                <DashboardSidebar
                  logo={mobileLogo}
                  items={navItems}
                  selected={selected}
                  user={effectiveUser}
                  onSignOut={handleSignOut}
                  signingOut={signingOut}
                  mobile
                  onClose={() => setMenuOpen(false)}
                  flat
                  className="h-full w-full"
                />
              </DrawerBody>
            </Drawer>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
