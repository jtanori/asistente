import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * §5.1: packages are the bottom layer — they must never import from apps/*.
 * Cheap, blunt, and it fails the build on a violation.
 */

function sourceFiles(dir: string, acc: string[] = []): string[] {
  if (!statSync(dir, { throwIfNoEntry: false })) return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) sourceFiles(full, acc);
    else if (/\.(ts|tsx)$/.test(entry)) acc.push(full);
  }
  return acc;
}

describe("layering convention (§5.1)", () => {
  const root = new URL("../../..", import.meta.url).pathname;
  const files = sourceFiles(join(root, "packages"));

  it("finds package sources to scan", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it("no package imports from apps/", () => {
    const violations = files.filter((file) => {
      const source = readFileSync(file, "utf8");
      return /from ["'].*\/apps\//.test(source) || /from ["']@ab\/(api|dashboard)/.test(source);
    });
    expect(violations).toEqual([]);
  });
});
