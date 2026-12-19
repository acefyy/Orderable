import test from "node:test";
import assert from "node:assert/strict";
import { aiExtractionSchema } from "@/lib/ai/schema";

const validExtraction = {
  messageType: "new_order",
  isOrder: true,
  isOrderUpdate: false,
  existingOrderReference: null,
  customerName: "Ayesha Khan",
  items: [{ name: "Black suit", quantity: 2, variant: "Medium", notes: null }],
  deliveryAddress: "Okara Cantt",
  paymentMethod: "cod",
  missingInformation: [],
  confidence: 0.93,
  summary: "Customer ordered 2 medium black suits with COD delivery to Okara Cantt.",
  suggestedReply: null,
  requiresHumanReview: true,
};

test("aiExtractionSchema accepts a complete order extraction", () => {
  const parsed = aiExtractionSchema.parse(validExtraction);
  assert.equal(parsed.items[0].name, "Black suit");
  assert.equal(parsed.paymentMethod, "cod");
});

test("aiExtractionSchema rejects out-of-range confidence and unknown payment methods", () => {
  assert.equal(
    aiExtractionSchema.safeParse({ ...validExtraction, confidence: 1.5 }).success,
    false,
  );
  assert.equal(
    aiExtractionSchema.safeParse({ ...validExtraction, paymentMethod: "bitcoin" }).success,
    false,
  );
  assert.equal(
    aiExtractionSchema.safeParse({
      ...validExtraction,
      items: [{ name: "Suit", quantity: 0, variant: null, notes: null }],
    }).success,
    false,
  );
});
