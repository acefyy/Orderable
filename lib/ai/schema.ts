import { z } from "zod";

export const aiOrderItemSchema = z.object({
  name: z.string(),
  quantity: z.number().int().positive(),
  variant: z.string().nullable(),
  notes: z.string().nullable().default(null),
});

export const aiExtractionSchema = z.object({
  messageType: z.enum(["new_order", "order_update", "cancellation", "inquiry", "casual", "ambiguous"]),
  isOrder: z.boolean(),
  isOrderUpdate: z.boolean(),
  existingOrderReference: z.string().nullable(),
  customerName: z.string().nullable(),
  items: z.array(aiOrderItemSchema),
  deliveryAddress: z.string().nullable(),
  paymentMethod: z.enum(["cod", "bank_transfer", "easypaisa", "jazzcash", "card", "unknown"]).nullable(),
  missingInformation: z.array(z.string()),
  confidence: z.number().min(0).max(1),
  summary: z.string(),
  suggestedReply: z.string().nullable(),
  requiresHumanReview: z.boolean(),
});

export type AiExtraction = z.infer<typeof aiExtractionSchema>;

export const aiExtractionJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "messageType",
    "isOrder",
    "isOrderUpdate",
    "existingOrderReference",
    "customerName",
    "items",
    "deliveryAddress",
    "paymentMethod",
    "missingInformation",
    "confidence",
    "summary",
    "suggestedReply",
    "requiresHumanReview",
  ],
  properties: {
    messageType: {
      type: "string",
      enum: ["new_order", "order_update", "cancellation", "inquiry", "casual", "ambiguous"],
    },
    isOrder: { type: "boolean" },
    isOrderUpdate: { type: "boolean" },
    existingOrderReference: { type: ["string", "null"] },
    customerName: { type: ["string", "null"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "quantity", "variant", "notes"],
        properties: {
          name: { type: "string" },
          quantity: { type: "integer", minimum: 1 },
          variant: { type: ["string", "null"] },
          notes: { type: ["string", "null"] },
        },
      },
    },
    deliveryAddress: { type: ["string", "null"] },
    paymentMethod: {
      type: ["string", "null"],
      enum: ["cod", "bank_transfer", "easypaisa", "jazzcash", "card", "unknown", null],
    },
    missingInformation: { type: "array", items: { type: "string" } },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    summary: { type: "string" },
    suggestedReply: { type: ["string", "null"] },
    requiresHumanReview: { type: "boolean" },
  },
} as const;
