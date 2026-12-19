import test from "node:test";
import assert from "node:assert/strict";

const SECRET = "0123456789abcdef0123456789abcdef";
process.env.WORKER_INTERNAL_SECRET = SECRET;

const { verifyWorkerRequest } = await import("@/lib/security/worker-auth");

test("verifyWorkerRequest accepts a matching bearer secret", () => {
  const request = new Request("http://localhost/api/internal", {
    headers: { authorization: `Bearer ${SECRET}` },
  });
  assert.equal(verifyWorkerRequest(request), null);
});

test("verifyWorkerRequest rejects missing, malformed, and wrong tokens", () => {
  assert.equal(verifyWorkerRequest(new Request("http://localhost/api/internal"))?.status, 401);
  assert.equal(
    verifyWorkerRequest(
      new Request("http://localhost/api/internal", { headers: { authorization: SECRET } }),
    )?.status,
    401,
  );
  assert.equal(
    verifyWorkerRequest(
      new Request("http://localhost/api/internal", {
        headers: { authorization: `Bearer ${"f".repeat(32)}` },
      }),
    )?.status,
    401,
  );
});
