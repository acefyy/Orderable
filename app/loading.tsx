import { Spinner } from "@/components/base/spinner/spinner";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 py-10">
      <Spinner size="lg" />
      <p className="text-body-2-regular text-text-secondary">Loading your orders…</p>
    </div>
  );
}
