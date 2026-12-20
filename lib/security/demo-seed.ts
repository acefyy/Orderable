export function demoSeedConfiguration(environment: Record<string, string | undefined>) {
  if (environment.NODE_ENV === "production" || environment.SEED_DEMO_ALLOWED !== "true") {
    throw new Error("Demo seeding is development-only. Set SEED_DEMO_ALLOWED=true explicitly.");
  }
  const databaseUrl = environment.SEED_DEMO_DATABASE_URL?.trim();
  if (!databaseUrl || databaseUrl === environment.DATABASE_URL?.trim()) {
    throw new Error("Set SEED_DEMO_DATABASE_URL to a separate disposable development database.");
  }
  const parsed = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw new Error("SEED_DEMO_DATABASE_URL must be a PostgreSQL URL.");
  }
  return { databaseUrl };
}
