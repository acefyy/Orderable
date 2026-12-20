import { Breadcrumb, BreadcrumbItem } from "@/components/base/breadcrumb/breadcrumb";

export function PageBreadcrumb({ current }: { current: string }) {
  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbItem href="/">Overview</BreadcrumbItem>
      <BreadcrumbItem current>{current}</BreadcrumbItem>
    </Breadcrumb>
  );
}
