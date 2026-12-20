"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RiChat3Line, RiDashboardLine, RiMenuLine } from "@remixicon/react";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import {
  DashboardSidebar,
  type DashboardNavItem,
} from "@/components/application/dashboard/dashboard-sidebar";
import { Button } from "@/components/base/buttons/button";
import { BrandLockup } from "@/components/orderable/brand-lockup";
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
  const selected = pathname === "/" ? "overview" : (pathname.split("/")[1] ?? "overview");

  if (
    pathname.startsWith("/setup") ||
    pathname.startsWith("/connect") ||
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/demo") ||
    (!user && pathname === "/")
  ) {
    return <>{children}</>;
  }

  const navItems: DashboardNavItem[] = [
    { key: "overview", label: "Overview", icon: RiDashboardLine, href: "/" },
    {
      key: "orders",
      label: "Orders",
      icon: RiChat3Line,
      href: "/orders",
      badge: pendingCount > 0 ? String(pendingCount) : undefined,
    },
  ];

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/qr/sign-out", { method: "POST" });
    } finally {
      setSigningOut(false);
      router.replace("/setup");
      router.refresh();
    }
  };

  const logo = <BrandLockup className="px-0" />;

  return (
    <div className="min-h-dvh bg-background-full">
      <div className="mx-auto flex max-w-[1600px] gap-4 p-3 lg:gap-6 lg:p-6">
        <aside className="sticky top-6 hidden h-[calc(100dvh-3rem)] w-[260px] shrink-0 self-start lg:flex">
          <DashboardSidebar
            logo={logo}
            items={navItems}
            selected={selected}
            user={user}
            onSignOut={handleSignOut}
            signingOut={signingOut}
            className="h-full w-full"
          />
        </aside>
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
                  logo={logo}
                  items={navItems}
                  selected={selected}
                  user={user}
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
