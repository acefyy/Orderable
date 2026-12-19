import { extractOrderFromMessages } from "@/lib/ai/groq";
import type { AiExtraction } from "@/lib/ai/schema";

export type ConversationTurn = {
  direction: "incoming" | "outgoing";
  content: string;
  timestamp?: string;
};

export type ActiveOrderContext = {
  id: string;
  status: string;
  customerName: string | null;
  deliveryAddress: string | null;
  paymentMethod: string | null;
  summary: string;
  missingInformation: string[];
  items: Array<{ itemName: string; quantity: number; variant: string | null; notes: string | null }>;
};

export type IncomingMessagePayload = {
  messageId: string;
  chatId: string;
  customerName?: string | null;
  customerPhone?: string | null;
  content: string;
  timestamp?: string;
};

export async function processIncomingMessage(
  message: IncomingMessagePayload,
  history: ConversationTurn[] = [],
  activeOrder: ActiveOrderContext | null = null,
): Promise<AiExtraction> {
  const promptMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [];

  if (activeOrder) {
    const itemsText =
      activeOrder.items.length > 0
        ? activeOrder.items
            .map(
              (item) =>
                `${item.quantity}x ${item.itemName}${item.variant ? ` (${item.variant})` : ""}${item.notes ? ` [${item.notes}]` : ""}`,
            )
            .join(", ")
        : "None recorded yet";

    promptMessages.push({
      role: "system",
      content: [
        "ACTIVE OPEN ORDER FOR THIS CUSTOMER:",
        `- Order ID: ${activeOrder.id}`,
        `- Status: ${activeOrder.status}`,
        `- Customer Name: ${activeOrder.customerName ?? "Unknown"}`,
        `- Items: ${itemsText}`,
        `- Delivery Address: ${activeOrder.deliveryAddress ?? "Missing"}`,
        `- Payment Method: ${activeOrder.paymentMethod ?? "Not specified"}`,
        `- Missing Info: ${activeOrder.missingInformation.length ? activeOrder.missingInformation.join(", ") : "None"}`,
        `- Summary: ${activeOrder.summary}`,
        "If the latest customer message provides missing details, modifies, or cancels this order, set isOrderUpdate = true and existingOrderReference = 'latest'.",
      ].join("\n"),
    });
  }

  for (const turn of history) {
    const text = turn.content.trim();
    if (!text) continue;
    promptMessages.push({
      role: turn.direction === "outgoing" ? "assistant" : "user",
      content: text,
    });
  }

  const latestText = message.content.trim();
  const lastTurn = history[history.length - 1];
  if (!lastTurn || lastTurn.direction !== "incoming" || lastTurn.content.trim() !== latestText) {
    promptMessages.push({
      role: "user",
      content: latestText,
    });
  }

  return extractOrderFromMessages(promptMessages);
}
