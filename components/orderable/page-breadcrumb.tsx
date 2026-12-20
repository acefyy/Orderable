"use client";

import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem } from "@/components/base/breadcrumb/breadcrumb";

export function PageBreadcrumb({ current }: { current: string }) {
  const pathname = usePathname();
  const homeHref = pathname.startsWith("/demo") ? "/demo" : "/";

  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbItem href={homeHref}>Overview</BreadcrumbItem>
      <BreadcrumbItem current>{current}</BreadcrumbItem>
    </Breadcrumb>
  );
}
