import { existsSync, readFileSync } from "node:fs";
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

function appFile(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../app/${relativePath}`, import.meta.url)),
    "utf8",
  );
}

test("route-group root layouts scope legacy styles below ACME shell utilities", () => {
  expect(existsSync(fileURLToPath(new URL("../app/layout.tsx", import.meta.url)))).toBe(
    false,
  );

  const acmeLayout = appFile("(acme)/layout.tsx");
  expect(acmeLayout).toContain('import "../acme.css"');
  expect(acmeLayout).not.toContain("globals.css");

  const legacyLayout = appFile("(legacy)/layout.tsx");
  expect(legacyLayout).toContain('import "../globals.css"');
  expect(legacyLayout).toContain('import "../acme.css"');

  for (const [layout, lang] of [
    ["(marketing-es)/layout.tsx", "es"],
    ["(marketing-en)/layout.tsx", "en"],
  ] as const) {
    const marketingLayout = appFile(layout);
    expect(marketingLayout, layout).toContain('import "../acme.css"');
    expect(marketingLayout, layout).not.toContain("globals.css");
    expect(marketingLayout, layout).toContain(`lang="${lang}"`);
    expect(marketingLayout, layout).toContain("withI18n={false}");
  }

  const legacyCss = appFile("globals.css");
  expect(legacyCss).toContain("@layer theme, base, components, legacy, utilities;");
  expect(legacyCss).toContain("@layer legacy {");

  const acmeCss = appFile("acme.css");
  expect(acmeCss).toContain('@import "@ab/ui/theme.css"');
  expect(acmeCss).toContain("@layer theme, base, components, legacy, utilities;");
  expect(acmeCss).not.toContain("--legacy-");

  for (const page of [
    "(acme)/login/page.tsx",
    "(acme)/cambiar-password/page.tsx",
    "(acme)/onboarding/page.tsx",
    "(acme)/onboarding/layout.tsx",
    "(acme)/(app)/settings/page.tsx",
    "(acme)/(app)/settings/legal/page.tsx",
    "(acme)/(app)/page.tsx",
    "(acme)/(app)/layout.tsx",
    "(acme)/(app)/assistant/page.tsx",
    "(acme)/(app)/knowledge/page.tsx",
    "(acme)/(app)/inbox/page.tsx",
    "(acme)/(public)/privacy-policy/page.tsx",
    "(acme)/(public)/terms/page.tsx",
    "(acme)/(public)/data-rights/page.tsx",
    "(acme)/(public)/open-source/page.tsx",
    "(acme)/(public)/landing/page.tsx",
    "(marketing-es)/services/page.tsx",
    "(marketing-en)/en/services/page.tsx",
    "(marketing-es)/contact/page.tsx",
    "(marketing-en)/en/contact/page.tsx",
  ]) {
    const source = appFile(page);
    expect(source, page).not.toContain("globals.css");
    expect(source, page).not.toContain("acme.css");
  }
});

test("legacy route groups remain under the legacy root layout during migration", () => {
  for (const route of ["(legacy)/(app)/layout.tsx", "(acme)/(app)/page.tsx", "(acme)/(app)/layout.tsx"]) {
    expect(existsSync(fileURLToPath(new URL(`../app/${route}`, import.meta.url))), route).toBe(
      true,
    );
  }
  for (const route of [
    "(legacy)/(public)/layout.tsx",
    "(legacy)/(public)/privacy-policy/page.tsx",
    "(legacy)/(public)/terms/page.tsx",
    "(legacy)/(public)/data-rights/page.tsx",
    "(legacy)/(public)/open-source/page.tsx",
    "(legacy)/(app)/asistente/onboarding/page.tsx",
    "(legacy)/(app)/asistente/page.tsx",
    "(legacy)/(app)/settings/legal/page.tsx",
    "(legacy)/(app)/knowledge/page.tsx",
    "(legacy)/(app)/inbox/page.tsx",
    "(legacy)/(app)/settings/page.tsx",
    "(legacy)/(app)/settings/layout.tsx",
    "(acme)/settings/legal/page.tsx",
    "(acme)/settings/legal/layout.tsx",
    "(legacy)/(app)/page.tsx",
  ]) {
    expect(existsSync(fileURLToPath(new URL(`../app/${route}`, import.meta.url))), route).toBe(
      false,
    );
  }
  for (const route of [
    "(acme)/onboarding/page.tsx",
    "(acme)/(app)/page.tsx",
    "(acme)/(app)/assistant/page.tsx",
    "(acme)/(app)/knowledge/page.tsx",
    "(acme)/(app)/inbox/page.tsx",
    "(acme)/(app)/settings/page.tsx",
    "(acme)/(app)/settings/legal/page.tsx",
    "(acme)/(public)/privacy-policy/page.tsx",
    "(acme)/(public)/terms/page.tsx",
    "(acme)/(public)/data-rights/page.tsx",
    "(acme)/(public)/open-source/page.tsx",
    "(acme)/(public)/landing/page.tsx",
  ]) {
    expect(existsSync(fileURLToPath(new URL(`../app/${route}`, import.meta.url))), route).toBe(
      true,
    );
  }
});
