import assert from "node:assert/strict";
import test from "node:test";
import { getReadinessReport } from "@/lib/health";

const configured = {
  databaseConfigured: true,
  qrAuthConfigured: true,
  groqConfigured: true,
  workerSecretConfigured: true,
  workerUrlConfigured: true,
};

const readyDependencies = {
  checkDatabase: async () => true,
  checkWorker: async () => true,
};

test("readiness is healthy when required config and dependencies are available", async () => {
  const report = await getReadinessReport(configured, readyDependencies);
  assert.equal(report.ok, true);
  assert.equal(report.status, "ready");
  assert.deepEqual(report.checks.qrAuth, { configured: true, status: "ok" });
});

test("readiness fails when the database or worker cannot be reached", async () => {
  const databaseDown = await getReadinessReport(configured, {
    checkDatabase: async () => false,
    checkWorker: async () => true,
  });
  assert.equal(databaseDown.ok, false);
  assert.equal(databaseDown.checks.database.status, "unreachable");

  const workerDown = await getReadinessReport(configured, {
    checkDatabase: async () => true,
    checkWorker: async () => false,
  });
  assert.equal(workerDown.ok, false);
  assert.equal(workerDown.checks.worker.status, "unreachable");
});

test("readiness fails and skips probes when required configuration is absent", async () => {
  let probeCount = 0;
  const report = await getReadinessReport(
    {
      ...configured,
      databaseConfigured: false,
      qrAuthConfigured: false,
      groqConfigured: false,
      workerSecretConfigured: false,
    },
    {
      checkDatabase: async () => {
        probeCount += 1;
        return true;
      },
      checkWorker: async () => {
        probeCount += 1;
        return true;
      },
    },
  );

  assert.equal(report.ok, false);
  assert.equal(probeCount, 0);
  assert.equal(report.checks.database.status, "missing");
  assert.equal(report.checks.qrAuth.status, "missing");
  assert.equal(report.checks.groq.status, "missing");
  assert.equal(report.checks.workerSecret.status, "missing");
  assert.equal(report.checks.worker.status, "missing");
});
