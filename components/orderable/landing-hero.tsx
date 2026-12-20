import Link from "next/link";
import { RiArrowRightLine } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { QrConnect } from "@/components/orderable/qr-connect";

type LandingHeroProps = {
  screenshot?: never;
};

export function LandingHero({}: LandingHeroProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-background-full text-text-primary">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" aria-label="Orderable home">
          <BrandLockup className="px-0" />
        </Link>
        <nav className="flex items-center gap-3" aria-label="Main navigation">
          <Link
            href="/privacy"
            className="hidden text-body-2-medium text-text-secondary transition-colors hover:text-text-primary sm:inline"
          >
            Privacy
          </Link>
          <ButtonLink href="/demo" variant="secondary" size="small" trailingIcon={RiArrowRightLine}>
            Explore demo
          </ButtonLink>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 sm:py-14">
        <div className="text-center">
          <h1 className="mx-auto max-w-2xl text-display-3-medium tracking-tight text-text-primary sm:text-display-2-medium">
            Every WhatsApp order, organized in one inbox.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-body-large-regular text-text-secondary">
            Scan once to turn 1-to-1 customer chats into structured orders with items, delivery details, and missing info flagged before you confirm.
          </p>
        </div>

        <div className="mt-8 sm:mt-10">
          <QrConnect embedded />
        </div>

        <div className="mt-8 grid gap-6 border-t border-separator-border pt-6 text-left sm:grid-cols-3">
          <div>
            <p className="text-body-2-medium text-text-primary">Structured line items</p>
            <p className="mt-1 text-caption-1-regular text-text-secondary">
              Pulls product names, quantities, variants, and payment method from natural messages.
            </p>
          </div>
          <div>
            <p className="text-body-2-medium text-text-primary">Missing details caught</p>
            <p className="mt-1 text-caption-1-regular text-text-secondary">
              Flags incomplete addresses or unclear requests so nothing slips through.
            </p>
          </div>
          <div>
            <p className="text-body-2-medium text-text-primary">You stay in control</p>
            <p className="mt-1 text-caption-1-regular text-text-secondary">
              Review every order and suggested reply before anything goes back to WhatsApp.
            </p>
          </div>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between border-t border-separator-border px-5 py-5 text-caption-1-regular text-text-tertiary sm:px-8">
        <span>Built for 1-to-1 WhatsApp seller orders</span>
        <div className="flex items-center gap-4">
          <Link href="/demo" className="text-text-secondary transition-colors hover:text-text-primary">
            Demo
          </Link>
          <Link href="/privacy" className="text-text-secondary transition-colors hover:text-text-primary">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}
