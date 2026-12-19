import test from "node:test";
import assert from "node:assert/strict";

delete process.env.WORKER_INTERNAL_SECRET;

const { verifyWorkerRequest } = await import("@/lib/security/worker-auth");

test("verifyWorkerRequest returns 503 when the secret is unset", () => {
  const request = new Request("http://localhost/api/internal", {
    headers: { authorization: "Bearer 0123456789abcdef0123456789abcdef" },
  });
  assert.equal(verifyWorkerRequest(request)?.status, 503);
});
