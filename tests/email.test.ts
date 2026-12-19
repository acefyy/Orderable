import assert from "node:assert/strict";
import test from "node:test";
import { isEmailConfigured, sendAccountEmail } from "../lib/email";

const email = {
  to: "seller@example.test",
  subject: "Account notice",
  text: "A test message that must never be sent.",
};
const configuredEnv = {
  RESEND_API_KEY: "re_test_stub_only",
  EMAIL_FROM: "Orderable <noreply@example.test>",
};

test("email configuration requires both Resend settings", () => {
  assert.equal(isEmailConfigured(configuredEnv), true);
  assert.equal(isEmailConfigured({ RESEND_API_KEY: "key", EMAIL_FROM: " " }), false);
  assert.equal(isEmailConfigured({ RESEND_API_KEY: "", EMAIL_FROM: "noreply@example.test" }), false);
  assert.equal(isEmailConfigured({}), false);
});

test("unconfigured email delivery is explicit and does not call fetch", async () => {
  let called = false;
  await assert.rejects(
    sendAccountEmail(email, {
      env: {},
      fetchImpl: async () => {
        called = true;
        return new Response(null, { status: 200 });
      },
    }),
    { message: "Email delivery is unavailable. Configure RESEND_API_KEY and EMAIL_FROM." },
  );
  assert.equal(called, false);
});

test("configured email delivery posts through the injected fetch and accepts success", async () => {
  let called = false;
  await sendAccountEmail(email, {
    env: configuredEnv,
    fetchImpl: async (input, init) => {
      called = true;
      assert.equal(String(input), "https://api.resend.com/emails");
      assert.equal(init?.method, "POST");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer re_test_stub_only");
      assert.deepEqual(JSON.parse(String(init?.body)), {
        from: configuredEnv.EMAIL_FROM,
        to: [email.to],
        subject: email.subject,
        text: email.text,
      });
      assert.ok(init?.signal);
      return new Response(null, { status: 200 });
    },
  });
  assert.equal(called, true);
});

test("provider failures return sanitized errors without provider details", async () => {
  await assert.rejects(
    sendAccountEmail(email, {
      env: configuredEnv,
      fetchImpl: async () => new Response("private provider diagnostic token=secret", { status: 502 }),
    }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, "Email delivery failed. Please try again later.");
      assert.equal(error.message.includes("private provider"), false);
      assert.equal(error.message.includes("secret"), false);
      return true;
    },
  );
});

test("network failures are sanitized", async () => {
  await assert.rejects(
    sendAccountEmail(email, {
      env: configuredEnv,
      fetchImpl: async () => {
        throw new Error("private provider network detail");
      },
    }),
    { message: "Email delivery failed. Please try again later." },
  );
});

test("email requests time out within the configured bound", async () => {
  const startedAt = Date.now();
  await assert.rejects(
    sendAccountEmail(email, {
      env: configuredEnv,
      timeoutMs: 10,
      fetchImpl: async (_input, init) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("private timeout details")), { once: true });
      }),
    }),
    { message: "Email delivery failed. Please try again later." },
  );
  assert.ok(Date.now() - startedAt < 1_000);
});
