import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkTheme,
  contrastRatio,
  parseTheme,
  resolveValue,
} from "./check-token-parity.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, "..");

function tempFixture(themeCss, manifest = {}, componentFiles = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "ab-ui-parity-"));
  const themePath = path.join(dir, "theme.css");
  writeFileSync(themePath, themeCss);
  const components = path.join(dir, "src");
  mkdirSync(components, { recursive: true });
  for (const [name, content] of Object.entries(componentFiles)) {
    const file = path.join(components, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  const baseManifest = {
    source: { shortCommit: "test" },
    requiredTokens: [],
    requiredThemeMappings: {},
    requiredKeyframes: [],
    requiredContrastPairs: [],
    ...manifest,
  };
  return {
    dir,
    options: { themePath, manifest: baseManifest, componentRoots: [components] },
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

test("canonical theme passes the pinned ACME contract", () => {
  const result = checkTheme();
  assert.deepEqual(result.errors, []);
  assert.equal(result.summary.pinnedCommit, "51db31a");
});

test("required token declared only in .dark fails the light-only gate", () => {
  const fixture = tempFixture(`.dark { --scrim: #000; }`, {
    requiredTokens: ["scrim"],
    requiredThemeMappings: { "--color-scrim": "--scrim" },
  });
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("only inside a dark block")));
  } finally {
    fixture.cleanup();
  }
});

test("presence of a .dark block fails the light-only contract", () => {
  const fixture = tempFixture(`:root { --scrim: #000; } .dark { --scrim: #fff; }`, {
    lightOnly: { included: false },
    requiredTokens: ["scrim"],
  });
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("must remain light-only")));
  } finally {
    fixture.cleanup();
  }
});

test("missing @theme inline mapping fails", () => {
  const fixture = tempFixture(`:root { --primary: #0f766e; }`, {
    requiredTokens: ["primary"],
    requiredThemeMappings: { "--color-primary": "--primary" },
  });
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("missing required @theme inline mapping --color-primary")));
  } finally {
    fixture.cleanup();
  }
});

test("raw color outside theme fails", () => {
  const fixture = tempFixture(`:root { --primary: #0f766e; }`, {}, {
    "components/bad.tsx": `export const Bad = () => <div className="bg-[#ff0000]" />;\n`,
  });
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("raw color outside theme")));
  } finally {
    fixture.cleanup();
  }
});

test("raw Tailwind palette class outside theme fails", () => {
  const fixture = tempFixture(`:root { --primary: #0f766e; }`, {}, {
    "components/palette.tsx": `export const Bad = () => <div className="bg-red-500 text-white" />;\n`,
  });
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("raw color outside theme")));
  } finally {
    fixture.cleanup();
  }
});

test("contrast failure is detected and var chains resolve", () => {
  const fixture = tempFixture(
    `:root { --bg: #777777; --fg: #888888; } @theme inline { --color-fg: var(--fg); }`,
    {
      requiredTokens: ["bg", "fg"],
      requiredContrastPairs: [{ foreground: "--fg", background: "--bg", min: 4.5 }],
    }
  );
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("contrast --fg on --bg")));
    const parsed = parseTheme(`:root { --a: #fff; --b: var(--a); }`);
    assert.equal(resolveValue("--b", parsed.declarations), "#fff");
    assert.ok(contrastRatio("#ffffff", "#000000") > 20);
  } finally {
    fixture.cleanup();
  }
});
