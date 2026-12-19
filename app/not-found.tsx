import { RiCompass3Line } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-10">
      <div className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto grid size-12 place-items-center rounded-2lg bg-background-secondary-default text-foreground-icon-secondary">
          <RiCompass3Line className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-title-2-medium text-text-primary">Page not found</h1>
        <p className="mt-2 text-body-regular text-text-secondary">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
        <ButtonLink href="/" className="mt-6" variant="primary">
          Back to overview
        </ButtonLink>
      </div>
    </div>
  );
}
