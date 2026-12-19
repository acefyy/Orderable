"use client";

import Image from "next/image";
import { useThemeMode } from "@/components/application/theme/theme-toggle";
import { cx } from "@/utils/cx";

export function BrandLockup({ className }: { className?: string }) {
  const theme = useThemeMode();
  const variant = theme === "dark" ? "dark" : "light";

  return (
    <div className={cx("flex items-center gap-2 px-2 py-1", className)}>
      <Image
        src={`/brand/logos/svg/orderable-symbol-${variant}.svg`}
        alt=""
        width={32}
        height={32}
        unoptimized
        className="size-8 shrink-0"
      />
      <Image
        src={`/brand/logos/svg/orderable-wordmark-${variant}.svg`}
        alt="Orderable"
        width={180}
        height={33}
        unoptimized
        className="h-5 w-auto"
      />
    </div>
  );
}
