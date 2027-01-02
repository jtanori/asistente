import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  assert.equal(result.summary.pinnedCommit, "83b29a9");
});

test("canonical theme uses frozen Warm Coral palette, typography and compact radii", () => {
  const parsed = parseTheme(readFileSync(path.join(packageRoot, "src/theme.css"), "utf8"));
  assert.equal(parsed.declarations.get("--ws-canvas"), "#f7f5f2");
  assert.equal(parsed.declarations.get("--ws-surface"), "#ffffff");
  assert.equal(parsed.declarations.get("--ws-ink"), "#292522");
  assert.equal(parsed.declarations.get("--ws-muted"), "#6b6158");
  assert.equal(parsed.declarations.get("--ws-primary"), "#c84b2c");
  assert.equal(parsed.declarations.get("--ws-primary-hover"), "#b13e22");
  assert.equal(parsed.declarations.get("--ws-primary-pressed"), "#96331b");
  assert.equal(parsed.declarations.get("--ws-focus-ring"), "#b13e22");
  assert.equal(parsed.declarations.get("--ws-link"), "#96331b");
  assert.equal(parsed.declarations.get("--ws-nav"), "#e9ded3");
  assert.equal(parsed.declarations.get("--ws-success"), "#1f8a5b");
  assert.equal(parsed.declarations.get("--ws-success-text"), "#166542");
  assert.equal(parsed.declarations.get("--ws-info"), "#2b6cb0");
  assert.equal(parsed.declarations.get("--ws-human"), "#4338ca");
  assert.equal(parsed.declarations.get("--ws-brand-terracotta-decorative"), "#b85c4a");
  assert.equal(parsed.declarations.get("--brand-terracotta"), "var(--ws-brand-terracotta)");
  assert.equal(parsed.declarations.get("--success"), "var(--ws-success-text)");
  assert.equal(parsed.declarations.get("--canvas"), "var(--ws-canvas)");
  assert.equal(parsed.declarations.get("--focus-ring"), "var(--ws-focus-ring)");
  assert.equal(parsed.declarations.get("--text-display"), "30px");
  assert.equal(parsed.declarations.get("--text-display--line-height"), "38px");
  assert.equal(parsed.declarations.get("--text-body-sm"), "13px");
  assert.equal(parsed.themeInline.get("--radius-xs"), "0.25rem");
  assert.equal(parsed.themeInline.get("--radius-md"), "8px");
  assert.equal(parsed.themeInline.get("--radius-lg"), "8px");
  assert.equal(parsed.themeInline.get("--radius-xl"), "12px");
});

test("frozen token aliases and mappings resolve and every required frozen token is declared", () => {
  const manifest = JSON.parse(readFileSync(path.join(packageRoot, "acme-contract.json"), "utf8"));
  const parsed = parseTheme(readFileSync(path.join(packageRoot, "src/theme.css"), "utf8"));
  for (const token of ["canvas", "nav", "focus-ring", "link", "success-solid", "success-text", "secondary-text", "human-text", "on-ai-soft"]) {
    assert.ok(manifest.requiredTokens.includes(token), `${token} is in requiredTokens`);
    assert.ok(parsed.declarations.has(`--${token}`), `--${token} is declared`);
    assert.equal(manifest.requiredThemeMappings[`--color-${token}`], `--${token}`);
    assert.equal(parsed.themeInline.get(`--color-${token}`), `var(--${token})`);
    resolveValue(`--${token}`, parsed.declarations);
  }
  const result = checkTheme();
  assert.deepEqual(result.errors, []);
  assert.equal(result.summary.requiredTokens, manifest.requiredTokens.length);
  assert.ok(result.summary.requiredTokens >= 150);
  assert.ok(result.summary.requiredMappings >= 115);
  assert.ok(result.summary.contrastPairs >= 74);
});

test("focus-ring contrast negative control fails on Warm Sand, Hover and Inset", () => {
  const failed = tempFixture(
    `:root { --focus-ring: #e06344; --sidebar: #e9ded3; --hover: #efe9e2; --inset: #f2ede7; --canvas: #f7f5f2; --surface: #ffffff; }`,
    {
      requiredTokens: ["focus-ring"],
      requiredContrastPairs: [
        { foreground: "--focus-ring", background: "--sidebar", min: 3 },
        { foreground: "--focus-ring", background: "--hover", min: 3 },
        { foreground: "--focus-ring", background: "--inset", min: 3 },
        { foreground: "--focus-ring", background: "--canvas", min: 3 },
        { foreground: "--focus-ring", background: "--surface", min: 3 },
      ],
    }
  );
  try {
    const result = checkTheme(failed.options);
    for (const surface of ["--sidebar", "--hover", "--inset"]) {
      assert.ok(
        result.errors.some((error) => error.includes(`contrast --focus-ring on ${surface}`)),
        `#e06344 must fail on ${surface}`
      );
    }
    assert.equal(result.errors.some((error) => error.includes("on --surface")), false);
  } finally {
    failed.cleanup();
  }
  const passed = tempFixture(
    `:root { --focus-ring: #b13e22; --sidebar: #e9ded3; --hover: #efe9e2; --inset: #f2ede7; --canvas: #f7f5f2; --surface: #ffffff; }`,
    {
      requiredTokens: ["focus-ring"],
      requiredContrastPairs: [
        { foreground: "--focus-ring", background: "--sidebar", min: 3 },
        { foreground: "--focus-ring", background: "--hover", min: 3 },
        { foreground: "--focus-ring", background: "--inset", min: 3 },
        { foreground: "--focus-ring", background: "--canvas", min: 3 },
        { foreground: "--focus-ring", background: "--surface", min: 3 },
      ],
    }
  );
  try {
    assert.deepEqual(checkTheme(passed.options).errors, []);
  } finally {
    passed.cleanup();
  }
});

test("missing frozen semantic token or mapping fails the parity gate", () => {
  const fixture = tempFixture(`:root { --primary: #c84b2c; }`, {
    requiredTokens: ["canvas"],
    requiredThemeMappings: { "--color-canvas": "--canvas" },
  });
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("missing required token --canvas")));
    assert.ok(result.errors.some((error) => error.includes("missing required @theme inline mapping --color-canvas")));
  } finally {
    fixture.cleanup();
  }
});

test("ambiguous frozen utility names text-muted and text-secondary are not used in components", () => {
  const roots = [
    path.join(packageRoot, "src"),
    path.resolve(packageRoot, "../../apps/dashboard/components"),
  ];
  const walk = (directory) => {
    const files = [];
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) files.push(...walk(full));
      else if (/\.(?:css|ts|tsx|js|jsx|mjs)$/.test(entry.name)) files.push(full);
    }
    return files;
  };
  for (const root of roots) {
    for (const file of walk(root)) {
      if (file.endsWith("theme.css")) continue;
      const text = readFileSync(file, "utf8");
      assert.equal(/(^|\s)text-muted($|\s)/m.test(text), false, `bare text-muted in ${file}`);
      assert.equal(/(^|\s)text-secondary($|\s)/m.test(text), false, `bare text-secondary in ${file}`);
    }
  }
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

test("compound .dark selectors fail the light-only contract and are excluded from baseline", () => {
  const fixture = tempFixture(
    `:root { --primary: #0f766e; } html.dark { --primary: #fff; --scrim: #000; }`,
    {
      lightOnly: { included: false },
      requiredTokens: ["primary", "scrim"],
      requiredThemeMappings: { "--color-primary": "--primary" },
      requiredContrastPairs: [{ foreground: "--primary", background: "--background", min: 1 }],
    }
  );
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("must remain light-only")));
    assert.ok(result.errors.some((error) => error.includes("required token --scrim is declared only inside a dark block")));
  } finally {
    fixture.cleanup();
  }
});

test("conditional declarations do not satisfy baseline tokens", () => {
  const fixture = tempFixture(
    `:root { --background: #fff; --foreground: #111; } @media (prefers-color-scheme: dark) { :root { --primary: #000; } }`,
    {
      requiredTokens: ["background", "foreground", "primary"],
      requiredThemeMappings: { "--color-primary": "--primary" },
    }
  );
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("required token --primary is not in baseline")));
  } finally {
    fixture.cleanup();
  }
});

test("all @theme inline blocks are merged and mappings must be exact var(target)", () => {
  const fixture = tempFixture(
    `:root { --primary: #0f766e; } @theme inline { --color-primary: var(--primary); } @theme inline { --color-muted: var(--primary) / 50%; }`,
    {
      requiredTokens: ["primary"],
      requiredThemeMappings: { "--color-primary": "--primary", "--color-muted": "--muted" },
    }
  );
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("--color-muted must map to var(--muted)")));
  } finally {
    fixture.cleanup();
  }
});

test("component token references must resolve to the theme and mappings", () => {
  const fixture = tempFixture(`:root { --primary: #0f766e; } @theme inline { --color-primary: var(--primary); }`, {}, {
    "components/Good.tsx": `const ok = "bg-primary text-primary bg-linear-to-r from-primary via-primary to-primary";\n`,
  });
  try {
    assert.deepEqual(checkTheme(fixture.options).errors, []);
  } finally {
    fixture.cleanup();
  }
  const bad = tempFixture(`:root { --primary: #0f766e; } @theme inline { --color-primary: var(--primary); }`, {}, {
    "components/Bad.tsx": `const bad = "bg-missing text-primary";\nconst raw = "color: var(--unknown-token)";\n`,
  });
  try {
    const result = checkTheme(bad.options);
    assert.ok(result.errors.some((error) => error.includes("without @theme inline mapping --color-missing")));
    assert.ok(result.errors.some((error) => error.includes("undefined token --unknown-token")));
  } finally {
    bad.cleanup();
  }
});

test("decorative-only terracotta token cannot be used as a text utility", () => {
  const fixture = tempFixture(
    `:root { --brand-terracotta-decorative: #b85c4a; } @theme inline { --color-brand-terracotta-decorative: var(--brand-terracotta-decorative); }`,
    {
      requiredTokens: ["brand-terracotta-decorative"],
      requiredThemeMappings: {
        "--color-brand-terracotta-decorative": "--brand-terracotta-decorative",
      },
      decorativeOnlyTokens: ["--brand-terracotta-decorative", "--color-brand-terracotta-decorative"],
    },
    { "components/Bad.tsx": `export const Bad = () => <span className="text-brand-terracotta-decorative" />;\n` }
  );
  try {
    const result = checkTheme(fixture.options);
    assert.ok(result.errors.some((error) => error.includes("decorative-only token brand-terracotta-decorative")));
  } finally {
    fixture.cleanup();
  }
});

test("a missing component scan directory fails loudly", () => {
  const fixture = tempFixture(`:root { --primary: #0f766e; }`);
  try {
    const result = checkTheme({
      ...fixture.options,
      componentRoots: [path.join(fixture.dir, "does-not-exist")],
    });
    assert.ok(result.errors.some((error) => error.includes("cannot scan component directory")));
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

test("canonical theme contract records visited pin and contracts version", () => {
  const manifest = JSON.parse(
    readFileSync(path.join(packageRoot, "acme-contract.json"), "utf8")
  );
  assert.equal(manifest.source.shortCommit, "83b29a9");
  assert.equal(manifest.source.contractsVersion, "3.0.0");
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
    const fallback = parseTheme(`:root { --a: var(--missing, #000); --b: var(--a); --c: var(--c); }`);
    assert.equal(resolveValue("--b", fallback.declarations), "#000");
    assert.throws(() => resolveValue("--missing", fallback.declarations), /undefined token --missing/);
    assert.throws(() => resolveValue("--c", fallback.declarations), /circular token reference at --c/);
  } finally {
    fixture.cleanup();
  }
});
