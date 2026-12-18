"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { RiSettings4Line, RiSideBarFill } from "@remixicon/react";
import { SettingsAppearance } from "@/components/application/settings/settings-appearance";
import { Counter } from "@/components/base/badges/counter";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalHeader } from "@/components/base/modal/modal";
import { SearchField } from "@/components/base/search-field/search-field";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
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
  className?: string;
  onNavigate?: () => void;
}

export function DashboardSidebar({ items, selected, className, onNavigate }: DashboardSidebarProps) {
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
      {showSettings && (
        <Button
          variant="ghost"
          leadingIcon={RiSettings4Line}
          aria-label="Settings"
          iconOnly={collapsed}
          className="justify-start"
          onClick={() => setSettingsOpen(true)}
        >
          {!collapsed && "Settings"}
        </Button>
      )}
      <Modal size="lg" isOpen={settingsOpen} onOpenChange={setSettingsOpen}>
        <ModalHeader title="Appearance" />
        <ModalBody>
          <SettingsAppearance />
        </ModalBody>
      </Modal>
    </div>
  );
}
