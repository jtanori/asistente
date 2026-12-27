import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

function variableNames(css: string): Set<string> {
  return new Set(
    [...css.matchAll(/--([a-z0-9-]+)\s*:/g)].map((match) => match[1] ?? ""),
  );
}

test("auth theme root variables do not collide with legacy dashboard tokens", () => {
  const legacyCss = readFileSync(
    fileURLToPath(new URL("../app/globals.css", import.meta.url)),
    "utf8",
  );
  const themeCss = readFileSync(
    fileURLToPath(new URL("../../../packages/ui/src/theme.css", import.meta.url)),
    "utf8",
  );
  const legacyNames = variableNames(legacyCss);
  const themeNames = variableNames(themeCss);
  expect([...legacyNames].filter((name) => themeNames.has(name))).toEqual([]);
});
