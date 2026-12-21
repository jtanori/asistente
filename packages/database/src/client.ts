import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export type Db = PostgresJsDatabase<Record<string, never>>;

/** Every live client, so a graceful shutdown can end them (6.1). */
const clients = new Set<ReturnType<typeof postgres>>();

export function createDb(url: string): Db {
  const client = postgres(url);
  clients.add(client);
  return drizzle(client);
}

/** Stops new queries and lets in-flight ones finish (bounded by `timeout`). */
export async function closeAllConnections(): Promise<void> {
  await Promise.all([...clients].map((client) => client.end({ timeout: 5 })));
  clients.clear();
}
