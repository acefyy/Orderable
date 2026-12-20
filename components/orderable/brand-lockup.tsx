"use client";

import Image from "next/image";
import { useThemeMode } from "@/components/application/theme/theme-toggle";
import { cx } from "@/utils/cx";

export function BrandLockup({
  className,
  collapsed = false,
}: {
  className?: string;
  collapsed?: boolean;
}) {
  const theme = useThemeMode();
  const variant = theme === "dark" ? "dark" : "light";

  return (
    <div
      className={cx(
        "flex items-center overflow-hidden py-1 transition-[width,gap] duration-300 ease-in-out",
        collapsed ? "w-9 justify-center gap-0 px-0" : "gap-2 px-2",
        className,
      )}
    >
      <Image
        src={`/brand/logos/svg/orderable-symbol-${variant}.svg`}
        alt="Orderable"
        width={32}
        height={32}
        unoptimized
        className="size-8 shrink-0"
      />
      <span
        aria-hidden={collapsed || undefined}
        className={cx(
          "flex min-w-0 items-center overflow-hidden transition-[max-width,opacity,filter] duration-300 ease-in-out",
          collapsed ? "max-w-0 opacity-0 blur-[3px]" : "max-w-[180px] opacity-100 blur-0",
        )}
      >
        <Image
          src={`/brand/logos/svg/orderable-wordmark-${variant}.svg`}
          alt="Orderable"
          width={180}
          height={33}
          unoptimized
          className="h-5 w-auto shrink-0"
        />
      </span>
    </div>
  );
}
