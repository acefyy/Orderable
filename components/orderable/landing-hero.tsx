"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiShieldCheckLine,
  RiSparklingLine,
  RiWhatsappLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { toast } from "@/components/base/toast/toast";
import { BrandLockup } from "@/components/orderable/brand-lockup";
import { OrderStatusChip } from "@/components/orderable/order-status-chip";
import type { OrderStatus } from "@/lib/types";

type DemoScenario = {
  key: string;
  tab: string;
  customerName: string;
  customerPhone: string;
  message: string;
  status: OrderStatus;
  items: Array<{ name: string; qty: number; variant?: string }>;
  address: string | null;
  payment: string;
  missing: string[];
  suggestedReply: string;
};

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    key: "complete",
    tab: "Complete",
    customerName: "Ayesha Khan",
    customerPhone: "+92 300 4512890",
    message:
      "Assalam o alaikum, 2 black lawn suits chahiye medium size mein. House 14, DHA Phase 4 Lahore, COD.",
    status: "pending",
    items: [{ name: "Black lawn suit", qty: 2, variant: "Medium" }],
    address: "House 14, DHA Phase 4, Lahore",
    payment: "COD",
    missing: [],
    suggestedReply:
      "Walaikum Assalam Ayesha! 2x Black lawn suit (Medium) for House 14, DHA Phase 4 Lahore (COD) noted. Confirming your order shortly.",
  },
  {
    key: "missing",
    tab: "Missing info",
    customerName: "Hira Boutique",
    customerPhone: "+92 321 7789012",
    message: "Bhai 3 cotton shirts bhej do large size, payment EasyPaisa kar dungi.",
    status: "needs_information",
    items: [{ name: "Cotton shirt", qty: 3, variant: "Large" }],
    address: null,
    payment: "EasyPaisa",
    missing: ["Delivery address"],
    suggestedReply:
      "Thank you! Could you please share your complete delivery address and city so we can dispatch your 3 Large cotton shirts?",
  },
  {
    key: "update",
    tab: "Order edit",
    customerName: "Sana Malik",
    customerPhone: "+92 301 5567890",
    message: "Actually 1 medium aur 1 large kar dein, address Model Town Lahore.",
    status: "pending",
    items: [
      { name: "Lawn suit", qty: 1, variant: "Medium" },
      { name: "Lawn suit", qty: 1, variant: "Large" },
    ],
    address: "Model Town, Lahore",
    payment: "COD",
    missing: [],
    suggestedReply:
      "Updated your order to 1x Medium and 1x Large for Model Town, Lahore. Let us know if you need any other changes!",
  },
];

export function LandingHero() {
  const [scenarioKey, setScenarioKey] = useState<string>(DEMO_SCENARIOS[0].key);
  const scenario = DEMO_SCENARIOS.find((item) => item.key === scenarioKey) ?? DEMO_SCENARIOS[0];


  const handleCopyReply = async () => {
    try {
      await navigator.clipboard.writeText(scenario.suggestedReply);
      toast.success("Suggested reply copied");
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background-full">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <BrandLockup className="px-0" />
        <div className="flex items-center gap-2">
          <ButtonLink href="/sign-in" variant="ghost">
            Sign in
          </ButtonLink>
          <ButtonLink href="/sign-up" variant="primary" trailingIcon={RiArrowRightLine}>
            Get started
          </ButtonLink>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-5 pb-12 pt-4 sm:px-8">
        <div className="grid w-full items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-start gap-6"
          >
            <Chip color="lime" className="inline-flex items-center gap-1.5">
              <RiWhatsappLine className="size-3.5" aria-hidden />
              <span>WhatsApp order inbox</span>
            </Chip>

            <div className="flex flex-col gap-3">
              <h1 className="text-display-2-medium tracking-tight text-text-primary sm:text-display-1-medium">
                WhatsApp chats in. Structured orders out.
              </h1>
              <p className="max-w-lg text-body-regular text-text-secondary">
                Orderable monitors your 1-to-1 WhatsApp chats, extracts items, addresses, and missing
                details with AI, and keeps every confirmation in your hands.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink
                href="/sign-up"
                size="medium"
                variant="primary"
                trailingIcon={RiArrowRightLine}
              >
                Create workspace
              </ButtonLink>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-body-2-regular text-text-tertiary">
              <span className="inline-flex items-center gap-1.5">
                <RiCheckLine className="size-4 text-accent-600" aria-hidden />
                QR or phone pairing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <RiErrorWarningLine className="size-4 text-accent-600" aria-hidden />
                Flags missing info
              </span>
              <span className="inline-flex items-center gap-1.5">
                <RiShieldCheckLine className="size-4 text-accent-600" aria-hidden />
                Never auto-replies
              </span>
            </div>

            <p className="text-body-2-regular text-text-tertiary">
              Already using Orderable?{" "}
              <Link href="/sign-in" className="text-body-2-medium text-accent-600 hover:underline">
                Sign in to your inbox
              </Link>
            </p>
          </motion.div>

          <motion.section
            aria-label="Interactive order extraction preview"
            initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-sm sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator-border pb-4">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-accent-50 text-accent-600">
                  <RiSparklingLine className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-body-medium text-text-primary">Live AI extraction</p>
                  <p className="text-caption-1-regular text-text-tertiary">
                    Pick a message to see how Orderable structures it
                  </p>
                </div>
              </div>
              <Chip color="neutral" className="inline-flex items-center gap-1.5">
                <StatusDot />
                <span>Preview</span>
              </Chip>
            </div>

            <div className="mt-4">
              <SegmentedControl
                selectedKeys={[scenarioKey]}
                onSelectionChange={(keys) => {
                  const first = Array.from(keys)[0];
                  if (first !== undefined) setScenarioKey(String(first));
                }}
                aria-label="Demo WhatsApp scenarios"
              >
                {DEMO_SCENARIOS.map((item) => (
                  <SegmentedControlItem key={item.key} id={item.key}>
                    {item.tab}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>

            <div className="mt-4 rounded-2xl bg-background-secondary-default p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption-1-semibold text-text-primary">
                  {scenario.customerName}
                </span>
                <span className="text-caption-2-regular text-text-tertiary">
                  {scenario.customerPhone}
                </span>
              </div>
              <p className="mt-1.5 text-body-2-regular text-text-secondary">
                &ldquo;{scenario.message}&rdquo;
              </p>
            </div>

            <div className="mt-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                  Extracted order
                </span>
                <OrderStatusChip status={scenario.status} />
              </div>

              <div className="mt-3 flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {scenario.items.map((item, idx) => (
                    <Chip key={`${item.name}-${idx}`} color="blue" variant="subtle">
                      {item.qty}× {item.name}
                      {item.variant ? ` · ${item.variant}` : ""}
                    </Chip>
                  ))}
                  <Chip color="neutral" variant="subtle">
                    {scenario.payment}
                  </Chip>
                </div>

                <div className="flex items-center justify-between gap-2 text-body-2-regular">
                  <span className="text-text-tertiary">Delivery</span>
                  <span className={scenario.address ? "text-text-primary" : "text-text-error-primary"}>
                    {scenario.address ?? "Missing delivery address"}
                  </span>
                </div>

                {scenario.missing.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {scenario.missing.map((gap) => (
                      <Chip key={gap} color="yellow" variant="subtle">
                        Missing: {gap}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-start justify-between gap-3 rounded-xl bg-background-secondary-default p-3">
                <div className="min-w-0">
                  <p className="text-caption-2-semibold uppercase tracking-wide text-text-tertiary">
                    Suggested reply
                  </p>
                  <p className="mt-1 text-caption-1-regular text-text-secondary">
                    {scenario.suggestedReply}
                  </p>
                </div>
                <Button
                  size="xs"
                  variant="secondary"
                  iconOnly
                  leadingIcon={RiFileCopyLine}
                  aria-label="Copy suggested reply"
                  onClick={handleCopyReply}
                />
              </div>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  );
}
