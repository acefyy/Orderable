import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DurableIngestQueue } from "../worker/queue";

test("durable ingest queue recovers persisted entries and preserves seller FIFO after failure", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dukanflow-queue-"));
  try {
    const first = new DurableIngestQueue<{ text: string }>(directory);
    await first.enqueue({ id: "seller-a:1", userId: "seller-a", payload: { text: "one" }, attempts: 0, nextAttemptAt: 0, lastError: null });
    await first.enqueue({ id: "seller-a:2", userId: "seller-a", payload: { text: "two" }, attempts: 0, nextAttemptAt: 0, lastError: null });
    await first.enqueue({ id: "seller-b:1", userId: "seller-b", payload: { text: "other" }, attempts: 0, nextAttemptAt: 0, lastError: null });

    const recovered = new DurableIngestQueue<{ text: string }>(directory);
    assert.equal((await recovered.head("seller-a"))?.id, "seller-a:1");
    await recovered.defer("seller-a:1", "temporary failure", 1000);
    assert.equal(await recovered.head("seller-a", 1000), null, "deferred head must block later seller messages");
    assert.equal((await recovered.head("seller-b", 1000))?.id, "seller-b:1", "other sellers drain independently");

    const afterRestart = new DurableIngestQueue<{ text: string }>(directory);
    const saved = await afterRestart.list();
    assert.equal(saved.find((entry) => entry.id === "seller-a:1")?.attempts, 1);
    assert.equal(saved.find((entry) => entry.id === "seller-a:1")?.lastError, "temporary failure");
    await afterRestart.acknowledge("seller-b:1");
    await afterRestart.removeUser("seller-a");
    assert.deepEqual(await afterRestart.list(), [], "explicit account purge removes queued seller payloads");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("queue acknowledges only explicit success and keeps failed work indefinitely", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dukanflow-queue-"));
  try {
    const queue = new DurableIngestQueue<{ text: string }>(directory);
    await queue.enqueue({ id: "seller:message", userId: "seller", payload: { text: "order" }, attempts: 0, nextAttemptAt: 0, lastError: null });
    await queue.defer("seller:message", "receiver unavailable", 0);
    const [entry] = await queue.list();
    assert.equal(entry.id, "seller:message");
    assert.equal(entry.attempts, 1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
