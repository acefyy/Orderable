"use client";

import { Chip, type ChipColor } from "@/components/base/badges/chip";
import type { OrderStatus, WhatsAppConnectionStatus } from "@/lib/types";

const ORDER_STATUS_META: Record<OrderStatus, { label: string; color: ChipColor }> = {
  pending: { label: "Pending review", color: "blue" },
  needs_information: { label: "Needs information", color: "yellow" },
  confirmed: { label: "Confirmed", color: "lime" },
  rejected: { label: "Rejected", color: "rose" },
};

const WHATSAPP_STATUS_META: Record<WhatsAppConnectionStatus, { label: string; color: ChipColor }> = {
  connected: { label: "Connected", color: "lime" },
  qr_ready: { label: "Waiting for scan", color: "blue" },
  connecting: { label: "Connecting…", color: "cyan" },
  reconnecting: { label: "Reconnecting…", color: "yellow" },
  error: { label: "Connection error", color: "rose" },
  disconnected: { label: "Not connected", color: "neutral" },
};

export function OrderStatusChip({
  status,
  variant = "caption",
}: {
  status: OrderStatus;
  variant?: "bold" | "subtle" | "caption";
}) {
  const meta = ORDER_STATUS_META[status];
  return (
    <Chip variant={variant} color={meta.color}>
      {meta.label}
    </Chip>
  );
}

export function WhatsAppStatusChip({
  status,
  workerReachable = true,
}: {
  status: WhatsAppConnectionStatus;
  workerReachable?: boolean;
}) {
  if (!workerReachable && status !== "connected") {
    return (
      <Chip variant="caption" color="orange">
        Worker offline
      </Chip>
    );
  }
  const meta = WHATSAPP_STATUS_META[status];
  return (
    <Chip variant="caption" color={meta.color}>
      {meta.label}
    </Chip>
  );
}
