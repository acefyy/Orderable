import test from "node:test";
import assert from "node:assert/strict";
import { ordersToCsv } from "@/lib/data";
import { formatPhoneFromChatId } from "@/lib/orders/ingest";
import type { Order } from "@/lib/types";

function makeOrder(overrides: Partial<Order> = {}): Order {
  const now = new Date("2026-01-15T10:00:00.000Z").toISOString();
  return {
    id: "order-1",
    conversationId: "conv-1",
    customerName: "Ayesha Khan",
    customerPhone: "+923004512890",
    summary: "2 black suits, medium",
    status: "pending",
    paymentMethod: "COD",
    confidence: 0.92,
    receivedAt: now,
    createdAt: now,
    updatedAt: now,
    confirmedAt: null,
    rejectedAt: null,
    rejectionReason: null,
    deliveryAddress: "House 5, Okara Cantt",
    missingInformation: [],
    suggestedReply: null,
    items: [
      {
        id: "item-1",
        itemName: "Black suit",
        quantity: 2,
        variant: "Medium",
        notes: null,
      },
    ],
    messages: [],
    events: [],
    ...overrides,
  };
}

test("ordersToCsv escapes commas, quotes, and newlines", () => {
  const csv = ordersToCsv([
    makeOrder({
      customerName: 'Ayesha "AK" Khan',
      deliveryAddress: "House 5,\nOkara Cantt",
      summary: "2 suits, medium; COD",
      missingInformation: ["Delivery address", "Size or variant"],
    }),
  ]);

  const lines = csv.split("\r\n");
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Order ID,Status,Customer Name/);
  assert.ok(lines[1].includes('"Ayesha ""AK"" Khan"'));
  assert.ok(lines[1].includes('"House 5,\nOkara Cantt"'));
  assert.ok(lines[1].includes('"2 suits, medium; COD"'));
  assert.ok(lines[1].includes(",Delivery address; Size or variant,"));
  assert.ok(lines[1].includes(",92,"));
});

test("ordersToCsv formats items and empty fields", () => {
  const csv = ordersToCsv([
    makeOrder({
      status: "confirmed",
      confirmedAt: "2026-01-15T11:00:00.000Z",
      paymentMethod: null,
      deliveryAddress: null,
      items: [
        { id: "i1", itemName: "Lawn suit", quantity: 1, variant: null, notes: "gift wrap" },
        { id: "i2", itemName: "Dupatta", quantity: 3, variant: "White", notes: null },
      ],
    }),
  ]);

  const row = csv.split("\r\n")[1];
  assert.ok(row.startsWith("order-1,confirmed,Ayesha Khan,+923004512890,"));
  assert.ok(row.includes("1x Lawn suit - gift wrap; 3x Dupatta (White)"));
  assert.ok(row.includes("2026-01-15T11:00:00.000Z"));
});

test("formatPhoneFromChatId only treats phone-number JIDs as phone numbers", () => {
  assert.equal(formatPhoneFromChatId("923001234567@s.whatsapp.net"), "+923001234567");
  assert.equal(formatPhoneFromChatId("923001234567:12@s.whatsapp.net"), "+923001234567");
  assert.equal(formatPhoneFromChatId("123456789@lid"), null);
  assert.equal(formatPhoneFromChatId("manual:923001234567"), null);
  assert.equal(formatPhoneFromChatId("sim:923001234567"), null);
  assert.equal(formatPhoneFromChatId("123456789@lid", "+923001234567"), "+923001234567");
});
