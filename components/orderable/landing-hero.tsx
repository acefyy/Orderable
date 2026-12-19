import Image, { type ImageProps } from "next/image";
import Link from "next/link";
import { Manrope } from "next/font/google";
import { RiCheckLine, RiShieldCheckLine, RiWhatsappLine } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { cx } from "@/utils/cx";

const displayFont = Manrope({
  subsets: ["latin"],
  variable: "--font-landing-display",
  display: "swap",
});

type LandingHeroProps = {
  screenshot?: Pick<ImageProps, "src" | "alt" | "width" | "height">;
};

export function LandingHero({ screenshot }: LandingHeroProps) {
  return (
    <div className={cx("orderable-landing", displayFont.variable)}>
      <a href="#landing-content" className="landing-skip">Skip to content</a>

      <header className="landing-header landing-container">
        <Link href="/" aria-label="Orderable home" className="landing-brand">
          <BrandLockup className="px-0" />
        </Link>
        <nav aria-label="Main navigation" className="landing-nav">
          <ButtonLink href="/demo" variant="ghost" className="landing-nav-demo">
            View demo
          </ButtonLink>
          <ButtonLink href="/sign-in" variant="ghost" className="landing-nav-sign-in">
            Sign in
          </ButtonLink>
          <ButtonLink href="/sign-up" variant="secondary" className="landing-nav-action">
            Create workspace
          </ButtonLink>
        </nav>
      </header>

      <main id="landing-content" className="landing-main landing-container">
        <section aria-labelledby="landing-heading" className="landing-hero">
          <div className="landing-copy">
            <h1 id="landing-heading" className="landing-heading">
              Turn WhatsApp chats into orders you can review.
            </h1>
            <p className="landing-description">
              Orderable pulls out items, addresses, and missing details so you can confirm every order with confidence.
            </p>
            <div className="landing-actions">
              <ButtonLink href="/sign-up" variant="primary" className="landing-primary">
                Create workspace
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" className="landing-secondary">
                Explore the demo
              </ButtonLink>
            </div>
            <p className="landing-sign-in-copy">
              Already using Orderable?{" "}
              <Link href="/sign-in" className="landing-inline-link">Sign in to your inbox</Link>
            </p>
          </div>

          <figure className={cx("landing-stage", screenshot && "landing-stage-with-image")}>
            {screenshot ? (
              <Image
                {...screenshot}
                alt={screenshot.alt}
                sizes="(min-width: 1440px) 680px, (min-width: 960px) 52vw, 100vw"
                preload
                className="landing-product-image"
              />
            ) : (
              <>
                <div className="landing-stage-topline">
                  <span>Orderable</span>
                  <span>WhatsApp inbox</span>
                </div>
                <Image
                  src="/brand/logos/svg/orderable-symbol-white.svg"
                  alt=""
                  width={320}
                  height={320}
                  priority
                  className="landing-stage-symbol"
                />
                <div className="landing-stage-copy">
                  <p className="landing-stage-title">Read the message.<br />Review the order.</p>
                  <p className="landing-stage-note">You stay in control from first chat to final confirmation.</p>
                </div>
              </>
            )}
          </figure>
        </section>

        <ul className="landing-assurances" aria-label="How Orderable works">
          <li><RiWhatsappLine aria-hidden /><span>Pair by QR or phone</span></li>
          <li><RiCheckLine aria-hidden /><span>Catch missing information</span></li>
          <li><RiShieldCheckLine aria-hidden /><span>Never auto-replies</span></li>
        </ul>
      </main>

      <footer className="landing-footer landing-container">
        <p>For your 1-to-1 WhatsApp orders.</p>
        <Link href="/privacy" className="landing-privacy">Privacy</Link>
      </footer>
    </div>
  );
}
