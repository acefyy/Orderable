"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RiErrorWarningLine, RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center py-10">
      <div className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto grid size-12 place-items-center rounded-2lg bg-background-tertiary-error text-text-error-primary">
          <RiErrorWarningLine className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-title-2-medium text-text-primary">Something went wrong</h1>
        <p className="mt-2 text-body-regular text-text-secondary">
          We hit an unexpected error while loading this view. Your orders and messages are safe.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Button leadingIcon={RiRefreshLine} onClick={() => reset()}>
            Try again
          </Button>
          <Link
            href="/"
            className="inline-flex items-center rounded-lg px-3 py-2 text-body-2-medium text-text-secondary underline hover:text-text-primary"
          >
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  );
}
