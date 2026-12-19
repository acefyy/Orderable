import assert from "node:assert/strict";
import test from "node:test";
import { isConfirmedDisconnect } from "../lib/whatsapp/disconnect";

test("disconnect requires explicit worker acknowledgement for the correct seller", () => {
  const body = { ok: true, session: { userId: "seller-a", status: "disconnected" } };
  assert.equal(isConfirmedDisconnect(body, "seller-a"), true);
  for (const invalid of [null, {}, { ok: true }, { ...body, ok: false }, { ...body, session: { userId: "seller-b", status: "disconnected" } }, { ...body, session: { userId: "seller-a", status: "connected" } }]) {
    assert.equal(isConfirmedDisconnect(invalid, "seller-a"), false);
  }
  assert.equal(isConfirmedDisconnect(body, "seller-a", true), false);
  assert.equal(isConfirmedDisconnect({ ...body, pendingPurged: true }, "seller-a", true), true);
});
