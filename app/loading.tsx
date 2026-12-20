import { Skeleton, SkeletonText } from "@/components/base/skeleton/skeleton";
import { cx } from "@/utils/cx";

function SkeletonPanel({ className }: { className?: string }) {
  return (
    <div className={cx("rounded-3xl border border-border-button-default bg-background-secondary-default p-5", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton shape="text" className="h-4 w-32" />
          <Skeleton shape="text" className="h-3 w-52" />
        </div>
        <Skeleton shape="text" className="h-6 w-14" />
      </div>
      <SkeletonText lines={3} className="mt-6" />
    </div>
  );
}

export default function Loading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6 pb-8">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton shape="text" className="h-8 w-56" />
          <Skeleton shape="text" className="h-4 w-80 max-w-[70vw]" />
        </div>
        <Skeleton shape="rect" className="hidden h-10 w-28 sm:block" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="rounded-3xl border border-border-button-default bg-background-primary-default p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <Skeleton shape="circle" className="size-10" />
              <Skeleton shape="text" className="h-3 w-16" />
            </div>
            <Skeleton shape="text" className="mt-5 h-8 w-20" />
            <Skeleton shape="text" className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <SkeletonPanel className="min-h-72" />
        <SkeletonPanel className="min-h-72" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <SkeletonPanel className="min-h-64 xl:col-span-2" />
        <SkeletonPanel className="min-h-64" />
      </div>

      <p className="sr-only">Loading your orders…</p>
    </div>
  );
}
