"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RiChat3Line, RiDashboardLine, RiMenuLine, RiSmartphoneLine } from "@remixicon/react";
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
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/demo") ||
    pathname.startsWith("/setup") ||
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
    { key: "whatsapp", label: "WhatsApp", icon: RiSmartphoneLine, href: "/whatsapp" },
  ];

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
    } finally {
      setSigningOut(false);
      router.replace("/sign-in");
      router.refresh();
    }
  };

  return (
    <div className="min-h-dvh bg-background-full">
      <div className="mx-auto flex max-w-[1600px] gap-4 p-3 lg:gap-6 lg:p-6">
        <aside className="sticky top-6 hidden h-[calc(100dvh-3rem)] w-[260px] shrink-0 self-start flex-col gap-4 lg:flex">
          <BrandLockup />
          <DashboardSidebar
            items={navItems}
            selected={selected}
            user={user}
            onSignOut={handleSignOut}
            signingOut={signingOut}
            className="h-auto min-h-0 flex-1"
          />
        </aside>
        <main className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <BrandLockup className="px-0" />
            <Button
              iconOnly
              variant="secondary"
              leadingIcon={RiMenuLine}
              aria-label="Open navigation"
              onClick={() => setMenuOpen(true)}
            />
            <Drawer placement="start" size="sm" isOpen={menuOpen} onOpenChange={setMenuOpen}>
              <DrawerHeader title="Navigation" />
              <DrawerBody>
                <DashboardSidebar
                  items={navItems}
                  selected={selected}
                  user={user}
                  onSignOut={handleSignOut}
                  signingOut={signingOut}
                  onNavigate={() => setMenuOpen(false)}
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
