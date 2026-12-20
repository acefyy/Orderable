import Link from "next/link";
import { RiArrowRightLine, RiCheckLine, RiShieldCheckLine, RiWhatsappLine } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { QrConnect } from "@/components/orderable/qr-connect";
import { cx } from "@/utils/cx";

type LandingHeroProps = {
  screenshot?: never;
};

export function LandingHero({}: LandingHeroProps) {
  return (
    <div className="min-h-dvh bg-background-full text-text-primary">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
        <Link href="/" aria-label="Orderable home">
          <BrandLockup className="px-0" />
        </Link>
        <nav className="flex items-center gap-2" aria-label="Main navigation">
          <ButtonLink href="/demo" variant="ghost" size="small">
            View demo
          </ButtonLink>
          <ButtonLink href="/setup" variant="secondary" size="small" trailingIcon={RiArrowRightLine}>
            Connect WhatsApp
          </ButtonLink>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 pb-12 sm:px-8 lg:px-10 lg:pb-16">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:gap-16 lg:py-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-200 bg-accent-50 px-3 py-1.5 text-caption-1-semibold text-accent-700">
              <RiWhatsappLine className="size-4" aria-hidden />
              WhatsApp order inbox
            </div>
            <h1 className="mt-6 max-w-2xl text-display-2-medium tracking-tight text-text-primary sm:text-display-1-medium">
              Scan once. See every order clearly.
            </h1>
            <p className="mt-5 max-w-xl text-body-large-regular text-text-secondary">
              Orderable turns customer WhatsApp chats into a focused inbox with items, delivery details, missing information, and review-ready orders.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="#connect" variant="primary" trailingIcon={RiArrowRightLine}>
                Scan WhatsApp QR
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary">
                Explore the demo
              </ButtonLink>
            </div>
            <div className="mt-10 grid max-w-xl gap-3 sm:grid-cols-3">
              {[
                { Icon: RiCheckLine, label: "Catch missing details" },
                { Icon: RiWhatsappLine, label: "Keep chats in WhatsApp" },
                { Icon: RiShieldCheckLine, label: "Review before sending" },
              ].map(({ Icon, label }) => (
                <div key={label} className="flex items-start gap-2 rounded-2xl bg-background-secondary-default p-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />
                  <span className="text-body-2-medium text-text-primary">{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div id="connect" className={cx("scroll-mt-6", "rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-sm sm:p-6")}>
            <QrConnect embedded />
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl items-center justify-between border-t border-separator-border px-5 py-5 text-caption-1-regular text-text-tertiary sm:px-8 lg:px-10">
        <span>For your 1-to-1 WhatsApp orders.</span>
        <Link href="/privacy" className="text-text-secondary hover:text-text-primary">Privacy</Link>
      </footer>
    </div>
  );
}
