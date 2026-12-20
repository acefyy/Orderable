import assert from "node:assert/strict";
import test from "node:test";
import { demoSeedConfiguration } from "../lib/security/demo-seed";

const development = {
  SEED_DEMO_ALLOWED: "true",
  SEED_DEMO_DATABASE_URL: "postgresql://localhost/disposable",
};

test("demo seeding requires explicit opt-in and a separate database", () => {
  assert.throws(() => demoSeedConfiguration({}));
  assert.throws(() => demoSeedConfiguration({ ...development, NODE_ENV: "production" }));
  assert.throws(() => demoSeedConfiguration({ ...development, SEED_DEMO_ALLOWED: "false" }));
  assert.throws(() => demoSeedConfiguration({ ...development, DATABASE_URL: development.SEED_DEMO_DATABASE_URL }));
  assert.throws(() => demoSeedConfiguration({ ...development, SEED_DEMO_DATABASE_URL: "https://example.com" }));
});

test("demo seed returns only the disposable database configuration", () => {
  const result = demoSeedConfiguration({ ...development, DATABASE_URL: "postgresql://localhost/real" });
  assert.equal(result.databaseUrl, development.SEED_DEMO_DATABASE_URL);
});
