import test from "node:test";
import assert from "node:assert/strict";
import { readJsonBody } from "@/lib/api/request";
import { handleRouteError } from "@/lib/api/response";

test("readJsonBody parses valid JSON and treats empty bodies as {}", async () => {
  const valid = await readJsonBody(
    new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ hello: "world" }),
    }),
  );
  assert.equal(valid.ok, true);
  if (valid.ok) assert.deepEqual(valid.data, { hello: "world" });

  const empty = await readJsonBody(new Request("http://localhost/api/test", { method: "POST" }));
  assert.equal(empty.ok, true);
  if (empty.ok) assert.deepEqual(empty.data, {});
});

test("readJsonBody returns data null for malformed JSON", async () => {
  const result = await readJsonBody(
    new Request("http://localhost/api/test", { method: "POST", body: "{not-json" }),
  );
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.data, null);
});

test("readJsonBody rejects oversized payloads with 413", async () => {
  const body = JSON.stringify({ message: "x".repeat(2_000) });
  const result = await readJsonBody(
    new Request("http://localhost/api/test", { method: "POST", body }),
    { maxBytes: 100 },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.response.status, 413);
});

test("handleRouteError returns the requested status", async () => {
  const response = handleRouteError("Groq AI extraction failed", new Error("boom"), 502);
  assert.equal(response.status, 502);
  const payload = (await response.json()) as { error: string };
  assert.match(payload.error, /Groq AI extraction failed/);
});
