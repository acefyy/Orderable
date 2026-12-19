import assert from "node:assert/strict";
import test from "node:test";
import { buildAiHistory, isRetryableWhatsAppMessage } from "../lib/orders/processing";

test("AI history omits unsupported media and retains chronological message order", () => {
  const history = buildAiHistory([
    { direction: "incoming", content: "latest", timestamp: new Date("2026-12-19T12:00:00Z"), messageType: "text" },
    { direction: "incoming", content: "unsupported placeholder", timestamp: new Date("2026-12-19T11:00:00Z"), messageType: "unsupported_media" },
    { direction: "outgoing", content: "earlier", timestamp: new Date("2026-12-19T10:00:00Z"), messageType: "text" },
  ]);

  assert.deepEqual(history.map((message) => message.content), ["earlier", "latest"]);
  assert.equal(history[0]?.timestamp, "2026-12-19T10:00:00.000Z");
});

test("unsupported media is surfaced for manual review and cannot be retried", () => {
  assert.equal(isRetryableWhatsAppMessage("unsupported_media"), false);
  assert.equal(isRetryableWhatsAppMessage("text"), true);
});
