"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { RiLogoutBoxRLine, RiSettings4Line, RiSideBarFill } from "@remixicon/react";
import { SettingsAppearance } from "@/components/application/settings/settings-appearance";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Counter } from "@/components/base/badges/counter";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalHeader } from "@/components/base/modal/modal";
import { SearchField } from "@/components/base/search-field/search-field";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import type { SellerUser } from "@/lib/types";
import { cx } from "@/utils/cx";

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;

export interface DashboardNavItem {
  key: string;
  label: string;
  icon: IconComponent;
  href: string;
  badge?: string;
}

function NavItem({
  icon: Icon,
  label,
  badge,
  isSelected = false,
  collapsed = false,
  href,
  onClick,
}: {
  icon: IconComponent;
  label: string;
  badge?: ReactNode;
  isSelected?: boolean;
  collapsed?: boolean;
  href: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={isSelected ? "page" : undefined}
      aria-label={label}
      title={collapsed ? label : undefined}
      className={cx(
        "flex items-center justify-between overflow-hidden rounded-2lg p-2",
        "transition-[width,background-color] duration-300 ease-in-out motion-reduce:transition-none",
        "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        collapsed ? "w-9" : "w-full",
        isSelected
          ? "bg-linear-to-b from-accent-500 to-accent-600 shadow-nav-selected"
          : "hover:bg-background-secondary-hover",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon
          className={cx("size-5 shrink-0", isSelected ? "text-text-white" : "text-foreground-icon-secondary")}
          aria-hidden
        />
        {!collapsed && (
          <span
            className={cx(
              "text-body-medium whitespace-nowrap",
              isSelected ? "text-text-white" : "text-text-secondary",
            )}
          >
            {label}
          </span>
        )}
      </span>
      {!collapsed && badge}
    </Link>
  );
}

interface DashboardSidebarProps {
  items: DashboardNavItem[];
  selected: string;
  user?: SellerUser | null;
  onSignOut?: () => void;
  signingOut?: boolean;
  className?: string;
  onNavigate?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "O";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardSidebar({
  items,
  selected,
  user,
  onSignOut,
  signingOut = false,
  className,
  onNavigate,
}: DashboardSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLDivElement>(null);
  const fade = useScrollFade();
  const matches = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase());
  const visibleItems = items.filter((item) => matches(item.label));
  const showSettings = matches("Settings") || matches("Appearance");

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (settingsOpen || !search.current?.parentElement?.getClientRects().length) return;
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setCollapsed(false);
        requestAnimationFrame(() => search.current?.querySelector("input")?.focus());
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [settingsOpen]);

  return (
    <div
      className={cx(
        "flex min-h-0 flex-col gap-3 rounded-3xl border border-border-button-default bg-background-secondary-default p-3 shadow-sidebar",
        collapsed ? "w-16" : "w-full",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div ref={search} className={cx("min-w-0 flex-1", collapsed && "hidden")}>
          <SearchField
            aria-label="Filter navigation"
            placeholder="Quick search"
            value={query}
            onChange={setQuery}
          />
        </div>
        {!onNavigate && (
          <Button
            iconOnly
            leadingIcon={RiSideBarFill}
            variant="ghost"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={() => {
              setCollapsed(!collapsed);
              setQuery("");
            }}
            className={cx("rtl:-scale-x-100", collapsed && "-scale-x-100 rtl:scale-x-100")}
          />
        )}
      </div>
      <div className="relative min-h-0 grow">
        <nav
          aria-label="Main"
          onScroll={fade.onScroll}
          className="flex max-h-full flex-col gap-1 overflow-y-auto p-0.5"
        >
          {visibleItems.map((item) => (
            <NavItem
              icon={item.icon}
              href={item.href}
              label={item.label}
              key={item.key}
              collapsed={collapsed}
              isSelected={selected === item.key}
              onClick={onNavigate}
              badge={
                item.badge && (
                  <Counter color={selected === item.key ? "primary" : "neutral"}>{item.badge}</Counter>
                )
              }
            />
          ))}
          {!visibleItems.length && !showSettings && (
            <p className="p-2 text-body-regular text-text-tertiary">No results</p>
          )}
        </nav>
        <ScrollFade progress={fade.progress} surfaceClassName="from-background-secondary-default" />
      </div>

      <div className="flex flex-col gap-1 border-t border-separator-border pt-3">
        <ThemeToggle collapsed={collapsed} />
        {showSettings && (
          <button
            type="button"
            aria-label="Settings"
            title={collapsed ? "Settings" : undefined}
            onClick={() => setSettingsOpen(true)}
            className={cx(
              "flex cursor-pointer items-center gap-2 rounded-2lg p-2 text-body-medium text-text-secondary transition-colors duration-150",
              "hover:bg-background-secondary-hover hover:text-text-primary",
              "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
              collapsed && "justify-center",
            )}
          >
            <RiSettings4Line className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
            {!collapsed && <span>Appearance</span>}
          </button>
        )}

        {user && (
          <div
            className={cx(
              "mt-1 flex items-center justify-between gap-2 rounded-2lg border border-border-button-default bg-background-primary-default p-2",
              collapsed && "flex-col border-0 bg-transparent p-0",
            )}
          >
            {!collapsed && (
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-50 text-caption-1-semibold text-accent-700">
                  {getInitials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-body-2-medium text-text-primary">{user.name}</p>
                  <p className="truncate text-caption-2-regular text-text-tertiary">{user.email}</p>
                </div>
              </div>
            )}
            {onSignOut && (
              <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon={RiLogoutBoxRLine}
                aria-label="Sign out"
                title="Sign out"
                disabled={signingOut}
                onClick={onSignOut}
              />
            )}
          </div>
        )}
      </div>

      <Modal size="lg" isOpen={settingsOpen} onOpenChange={setSettingsOpen}>
        <ModalHeader title="Appearance" description="Choose light or dark mode and your accent color." />
        <ModalBody>
          <SettingsAppearance />
        </ModalBody>
      </Modal>
    </div>
  );
}
