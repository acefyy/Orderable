"use client";

import { useState } from "react";
import { Drawer, DrawerBody, DrawerHeader } from "@/components/base/drawer/drawer";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  RiChat3Line,
  RiDashboardLine,
  RiInformationLine,
  RiMenuLine,
  RiSmartphoneLine,
} from "@remixicon/react";
import { cx } from "@/utils/cx";
import { Announcement } from "@/components/base/announcement/announcement";
import {
  DashboardSidebar,
  type DashboardNavItem,
} from "@/components/application/dashboard/dashboard-sidebar";
import { Button } from "@/components/base/buttons/button";

const navItems: DashboardNavItem[] = [
  { key: "overview", label: "Overview", icon: RiDashboardLine, href: "/" },
  { key: "orders", label: "Orders", icon: RiChat3Line, href: "/orders" },
  { key: "whatsapp", label: "WhatsApp", icon: RiSmartphoneLine, href: "/whatsapp" },
];

function BrandLockup() {
  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <Image
        src="/brand/logos/svg/orderable-symbol-light.svg"
        alt=""
        width={32}
        height={32}
        unoptimized
        className="size-8 shrink-0"
      />
      <Image
        src="/brand/logos/svg/orderable-wordmark-light.svg"
        alt="orderable"
        width={180}
        height={33}
        unoptimized
        className="h-5 w-auto"
      />
    </div>
  );
}

export function AppShell({ children, demoMode }: { children: React.ReactNode; demoMode: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const selected = pathname === "/" ? "overview" : (pathname.split("/")[1] ?? "overview");

  if (pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")) return <>{children}</>;

  return (
    <div className="min-h-dvh bg-background-full">
      {demoMode && (
        <div className="sticky top-0 z-30 bg-background-secondary-default shadow-xs">
          <Announcement
            title={
              <>
                Demo mode
                <span className="ms-3 hidden text-body-2-regular text-text-secondary sm:inline">
                  You’re viewing sample orders and WhatsApp conversations.
                </span>
              </>
            }
            icon={RiInformationLine}
            actionLabel="Exit demo"
            onAction={() => router.replace("/sign-in")}
            className={cx(
              "mx-auto h-12 max-w-[1600px] flex-row items-center justify-between rounded-none border-0 bg-background-secondary-default px-3 py-2 lg:px-6",
              "[&>div]:flex-row [&>div]:items-center [&>div]:gap-2 [&>button]:w-auto [&>button]:shrink-0",
            )}
          />
        </div>
      )}
      <div className="mx-auto flex max-w-[1600px] gap-4 p-3 lg:gap-6 lg:p-6">
        <aside
          className={cx(
            "sticky hidden w-[260px] shrink-0 self-start flex-col gap-4 lg:flex",
            // Keep the same inset above and below the rail, including the h-12 strip.
            demoMode ? "top-18 h-[calc(100dvh-6rem)]" : "top-6 h-[calc(100dvh-3rem)]",
          )}
        >
          <BrandLockup />
          <DashboardSidebar items={navItems} selected={selected} className="h-auto min-h-0 flex-1" />
        </aside>
        <main className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <BrandLockup />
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
