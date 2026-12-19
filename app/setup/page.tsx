import { redirect } from "next/navigation";
import { RiCheckLine, RiDatabase2Line, RiKeyLine, RiSmartphoneLine, RiSparklingLine } from "@remixicon/react";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { env, isWebAppConfigured } from "@/lib/env";
import { cx } from "@/utils/cx";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (isWebAppConfigured()) {
    redirect("/");
  }

  const checks = [
    {
      name: "DATABASE_URL",
      configured: Boolean(env.DATABASE_URL),
      required: true,
      icon: RiDatabase2Line,
      description: "Neon PostgreSQL connection string for sellers, chats, and orders.",
    },
    {
      name: "BETTER_AUTH_SECRET",
      configured: Boolean(env.BETTER_AUTH_SECRET),
      required: true,
      icon: RiKeyLine,
      description: "Random 32+ character secret used to sign seller authentication sessions.",
    },
    {
      name: "GROQ_API_KEY",
      configured: Boolean(env.GROQ_API_KEY),
      required: false,
      icon: RiSparklingLine,
      description: "Server-only Groq API key for structured WhatsApp order extraction.",
    },
    {
      name: "WORKER_INTERNAL_SECRET",
      configured: Boolean(env.WORKER_INTERNAL_SECRET),
      required: false,
      icon: RiSmartphoneLine,
      description: "Separate 32+ character secret shared between the web app and WhatsApp worker.",
    },
  ];

  return (
    <main className="flex min-h-screen items-center justify-center bg-background-full p-6">
      <div className="w-full max-w-2xl rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-sm sm:p-8">
        <BrandLockup className="px-0" />
        <h1 className="mt-6 text-title-1-medium text-text-primary">Finish environment setup</h1>
        <p className="mt-2 text-body-regular text-text-secondary">
          Orderable is running in live mode. Add your Neon PostgreSQL database and secrets to{" "}
          <code className="rounded-md bg-background-secondary-default px-1.5 py-0.5 font-mono text-caption-1-semibold text-text-primary">
            .env.local
          </code>
          , run database migrations, and restart the server.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          {checks.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="flex items-start justify-between gap-4 rounded-2lg border border-border-button-default bg-background-secondary-default p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-background-primary-default text-foreground-icon-secondary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-mono text-body-medium text-text-primary">{item.name}</p>
                    <p className="mt-0.5 text-body-2-regular text-text-secondary">{item.description}</p>
                  </div>
                </div>
                <span
                  className={cx(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-caption-1-semibold",
                    item.configured
                      ? "bg-state-success-base text-state-success-text"
                      : item.required
                        ? "bg-background-tertiary-error text-text-error-primary"
                        : "bg-background-tertiary-default text-text-secondary",
                  )}
                >
                  {item.configured && <RiCheckLine className="size-3.5" aria-hidden />}
                  {item.configured ? "Configured" : item.required ? "Required" : "Recommended"}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-6 rounded-2lg border border-border-button-default bg-background-secondary-default p-4">
          <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">Quick start</p>
          <pre className="mt-2 overflow-x-auto font-mono text-caption-1-regular text-text-primary">
{`cp .env.example .env.local
# Add DATABASE_URL, BETTER_AUTH_SECRET, GROQ_API_KEY, WORKER_INTERNAL_SECRET
npm run db:migrate
npm run dev:all`}
          </pre>
        </div>
      </div>
    </main>
  );
}
