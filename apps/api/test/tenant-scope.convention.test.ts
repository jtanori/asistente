import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * §1.2 / §5.1 convention gate: any query in a route file that touches a
 * tenant-owned table must carry a `tenantId` condition, because in routes the
 * only legitimate source of tenantId is req.auth.
 *
 * `auth.ts` is exempt: /auth/login and /auth/change-password run BEFORE a
 * tenant is known (they look users up by email on purpose).
 */

const TENANT_TABLES = [
  "tenantChannels",
  "configVersions",
  "tenantModules",
  "knowledgeItems",
  "contacts",
  "conversations",
  "messages",
  "leads",
  "handoffs",
  "events",
  "knowledgeGapDispositions",
  "users",
  "auditLogs",
];

const EXEMPT_FILES = new Set(["auth.ts"]);

function routeFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) routeFiles(full, acc);
    else if (entry.endsWith(".ts")) acc.push(full);
  }
  return acc;
}

function statements(source: string): string[] {
  return source.split(";").filter((chunk) => chunk.trim().length > 0);
}

describe("tenant scope convention", () => {
  const files = routeFiles(new URL("../src/routes", import.meta.url).pathname);

  it("finds route files to scan (guard against a broken scan)", () => {
    expect(files.length).toBeGreaterThanOrEqual(3);
  });

  for (const file of files) {
    const name = file.split("/").pop() ?? file;
    if (EXEMPT_FILES.has(name)) continue;

    it(`${name}: every tenant-table query is scoped by tenantId`, () => {
      const source = readFileSync(file, "utf8");
      const violations: string[] = [];

      for (const statement of statements(source)) {
        const table = TENANT_TABLES.find((candidate) =>
          statement.includes(`.from(${candidate})`),
        );
        if (!table) continue;

        // `messages` is the one table reachable through an already-scoped
        // conversation: scoping by conversationId is accepted here only.
        const accepted = table === "messages" ? ["tenantId", "conversationId"] : ["tenantId"];
        if (!accepted.some((key) => statement.includes(key))) {
          violations.push(statement.trim().slice(0, 120).replace(/\s+/g, " "));
        }
      }

      expect(violations, `unscoped queries in ${name}`).toEqual([]);
    });
  }
});
