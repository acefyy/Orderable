import test from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit, resetRateLimitStore } from "@/lib/security/rate-limit";

test("checkRateLimit blocks after the limit within the window", () => {
  resetRateLimitStore();
  const options = { limit: 2, windowMs: 60_000 };
  const start = 1_000_000;

  assert.equal(checkRateLimit("user-a", options, start).allowed, true);
  assert.equal(checkRateLimit("user-a", options, start + 1_000).allowed, true);

  const blocked = checkRateLimit("user-a", options, start + 2_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 58);
});

test("checkRateLimit resets after the window and isolates keys", () => {
  resetRateLimitStore();
  const options = { limit: 1, windowMs: 10_000 };
  const start = 5_000_000;

  assert.equal(checkRateLimit("user-a", options, start).allowed, true);
  assert.equal(checkRateLimit("user-b", options, start).allowed, true);
  assert.equal(checkRateLimit("user-a", options, start + 5_000).allowed, false);
  assert.equal(checkRateLimit("user-a", options, start + 10_001).allowed, true);
});
