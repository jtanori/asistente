import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { defineConfig } from "drizzle-kit";

loadEnv({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

// Secret-manager injection: `DATABASE_URL_FILE=/run/secrets/...` (production
// compose). Same convention as apps/api/src/env.ts, so migrations run inside
// the production container without a plaintext URL in the environment.
for (const key of Object.keys(process.env)) {
  if (!key.endsWith("_FILE")) continue;
  const file = process.env[key];
  if (!file) continue;
  process.env[key.slice(0, -"_FILE".length)] = readFileSync(file, "utf8").trim();
}

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is not set");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
