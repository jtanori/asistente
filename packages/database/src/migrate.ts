import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { config as loadEnv } from "dotenv";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { fileURLToPath } from "node:url";
import { createDb } from "./client.ts";

/** SQL files produced by `drizzle-kit generate`. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../migrations", import.meta.url));

const ENV_FILE = fileURLToPath(new URL("../../../.env", import.meta.url));

/** Applies the drizzle-kit migrations folder to the database. */
export async function runMigrations(
  url: string,
  migrationsFolder: string = MIGRATIONS_FOLDER,
): Promise<void> {
  const db = createDb(url);
  await migrate(db, { migrationsFolder });
}

async function main(): Promise<void> {
  loadEnv({ path: ENV_FILE });
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  await runMigrations(url);
  console.log(`[migrate] applied migrations from ${MIGRATIONS_FOLDER}`);
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(resolve(entry)).href) {
  main().catch((error: unknown) => {
    console.error("[migrate] failed:", error);
    process.exit(1);
  });
}
