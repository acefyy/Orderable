import { aiExtractionSchema, type AiExtraction } from "@/lib/ai/schema";
import { extractOrderFromMessages } from "@/lib/ai/groq";

export type IncomingMessage = {
  messageId: string;
  chatId: string;
  customerName?: string | null;
  customerPhone?: string | null;
  content: string;
  timestamp?: string;
};

export async function processIncomingMessage(
  message: IncomingMessage,
  context: string[] = [],
): Promise<AiExtraction> {
  return extractOrderFromMessages([
    ...context.map((content) => ({ role: "user" as const, content })),
    { role: "user", content: message.content },
  ]);
}

export function simulationExtraction(
  sample: "complete" | "missing-address" | "inquiry" | "fragmented" | "modification" | "cancellation",
  message: string,
): AiExtraction {
  const output: AiExtraction =
    sample === "complete"
      ? {
          messageType: "new_order",
          isOrder: true,
          isOrderUpdate: false,
          existingOrderReference: null,
          customerName: null,
          items: [{ name: "Black suit", quantity: 2, variant: "Medium", notes: null }],
          deliveryAddress: "Okara Cantt",
          paymentMethod: "cod",
          missingInformation: [],
          confidence: 0.96,
          summary: "Customer requested two black suits in medium size for Okara Cantt with COD payment.",
          suggestedReply: null,
          requiresHumanReview: true,
        }
      : sample === "missing-address"
        ? {
            messageType: "new_order",
            isOrder: true,
            isOrderUpdate: false,
            existingOrderReference: null,
            customerName: null,
            items: [{ name: "Shirts", quantity: 3, variant: null, notes: null }],
            deliveryAddress: null,
            paymentMethod: "cod",
            missingInformation: ["Delivery address"],
            confidence: 0.91,
            summary: "Customer requested three shirts with COD payment.",
            suggestedReply: "Please share your complete delivery address so we can process your order.",
            requiresHumanReview: true,
          }
        : sample === "inquiry"
          ? {
              messageType: "inquiry",
              isOrder: false,
              isOrderUpdate: false,
              existingOrderReference: null,
              customerName: null,
              items: [],
              deliveryAddress: null,
              paymentMethod: null,
              missingInformation: [],
              confidence: 0.98,
              summary: "Customer is asking about the price of a black suit.",
              suggestedReply: null,
              requiresHumanReview: false,
            }
          : sample === "cancellation"
            ? {
                messageType: "cancellation",
                isOrder: true,
                isOrderUpdate: true,
                existingOrderReference: "latest",
                customerName: null,
                items: [],
                deliveryAddress: null,
                paymentMethod: null,
                missingInformation: ["Seller review for cancellation"],
                confidence: 0.93,
                summary: "Customer asked to cancel their previous order.",
                suggestedReply: null,
                requiresHumanReview: true,
              }
            : {
                messageType: sample === "modification" ? "order_update" : "new_order",
                isOrder: true,
                isOrderUpdate: sample === "modification" || sample === "fragmented",
                existingOrderReference:
                  sample === "modification" || sample === "fragmented" ? "latest" : null,
                customerName: null,
                items: [{ name: "Black suit", quantity: 2, variant: "1 medium, 1 large", notes: null }],
                deliveryAddress: sample === "fragmented" ? "Okara Cantt" : null,
                paymentMethod: sample === "fragmented" ? "cod" : null,
                missingInformation: sample === "fragmented" ? [] : ["Delivery address"],
                confidence: 0.9,
                summary:
                  sample === "modification"
                    ? "Customer changed the order to one medium and one large shirt."
                    : "Customer is building an order across several messages.",
                suggestedReply:
                  sample === "fragmented"
                    ? null
                    : "Please share your complete delivery address so we can process your order.",
                requiresHumanReview: true,
              };
  return aiExtractionSchema.parse({ ...output, summary: output.summary || message });
}
