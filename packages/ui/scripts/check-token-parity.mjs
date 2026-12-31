#!/usr/bin/env node
/**
 * Token-parity gate for the canonical Wasistant consumer theme (@ab/ui).
 *
 * It verifies the pinned ACME contract manifest against packages/ui/src/theme.css:
 * - baseline declarations are read only from top-level :root and @theme blocks;
 * - required semantic tokens are declared outside any .dark block (light-only),
 *   resolve through their var() chains, and are not hidden in conditional scopes;
 * - every required @theme inline mapping exists across all such blocks and maps
 *   exactly to var(target);
 * - required keyframes exist;
 * - required foreground/background pairs meet WCAG contrast thresholds;
 * - installed/wrapped component files do not use raw colors, undefined tokens,
 *   or missing theme mappings outside the canonical theme.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, "..");
const defaults = {
  themePath: path.join(packageRoot, "src/theme.css"),
  manifestPath: path.join(packageRoot, "acme-contract.json"),
  componentRoots: [
    path.join(packageRoot, "src"),
    path.resolve(packageRoot, "../../apps/dashboard/components"),
  ],
};

const DARK_CLASS = /\.dark(?![a-zA-Z0-9_-])/;
const RAW_TAILWIND_PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to|divide|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-\d{2,3})?(?:\/\d+)?\b/;
const COLOR_UTILITY =
  /\b(?:bg|text|border|ring-offset|ring|fill|stroke|outline|from|via|to|divide|accent|caret|decoration|placeholder|shadow)-([a-z][a-z0-9-]*)(?:\/[0-9]+)?\b/g;
const IGNORED_UTILITY_SUFFIXES = new Set([
  "xs", "sm", "md", "lg", "xl", "2xl", "3xl", "base", "left", "center",
  "right", "justify", "start", "end", "balance", "pretty", "wrap", "nowrap",
  "clip", "ellipsis", "transparent", "current", "inherit", "none", "solid",
  "dashed", "dotted", "double", "hidden", "collapse", "separate", "inset",
  "offset", "auto", "full", "screen", "min", "max", "fit", "b", "t", "l",
  "r", "x", "y", "e", "s", "w", "h", "radius",
]);
const RUNTIME_TOKEN_PREFIXES = ["radix-"];
const RUNTIME_TOKEN_NAMES = new Set(["tc-resources-width"]);

export function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Remove balanced blocks whose selector contains `.dark`, including compound selectors. */
export function removeDarkBlocks(css) {
  let output = "";
  let index = 0;
  let segmentStart = 0;
  while (index < css.length) {
    if (css[index] !== "{") {
      index += 1;
      continue;
    }
    const prelude = css.slice(segmentStart, index);
    let depth = 0;
    let cursor = index;
    for (; cursor < css.length; cursor += 1) {
      if (css[cursor] === "{") depth += 1;
      else if (css[cursor] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const body = css.slice(index + 1, cursor);
    if (!DARK_CLASS.test(prelude)) {
      output += prelude + "{" + removeDarkBlocks(body) + "}";
    }
    index = cursor + 1;
    segmentStart = index;
  }
  output += css.slice(segmentStart);
  return output;
}

function collectTopLevelBlocks(css) {
  const blocks = [];
  let index = 0;
  let segmentStart = 0;
  while (index < css.length) {
    if (css[index] !== "{") {
      index += 1;
      continue;
    }
    const rawPrelude = css.slice(segmentStart, index);
    const lastSemicolon = rawPrelude.lastIndexOf(";");
    const prelude = (lastSemicolon === -1 ? rawPrelude : rawPrelude.slice(lastSemicolon + 1)).trim();
    let depth = 0;
    let cursor = index;
    for (; cursor < css.length; cursor += 1) {
      if (css[cursor] === "{") depth += 1;
      else if (css[cursor] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    blocks.push({ prelude, body: css.slice(index + 1, cursor) });
    index = cursor + 1;
    segmentStart = index;
  }
  return blocks;
}

/** Keep only declarations at the top level of a block body; nested rules are ignored. */
function directDeclarationsText(body) {
  let direct = "";
  let depth = 0;
  for (const char of body) {
    if (char === "{") depth += 1;
    else if (char === "}") depth -= 1;
    else if (depth === 0) direct += char;
  }
  return direct;
}

export function parseDeclarations(css) {
  const declarations = new Map();
  const regex = /--([a-z0-9-]+)\s*:\s*([^;{}]+);/gi;
  let match;
  while ((match = regex.exec(css))) {
    declarations.set(`--${match[1]}`, match[2].trim().replace(/\s+/g, " "));
  }
  return declarations;
}

function isRootPrelude(prelude) {
  return prelude.split(",").some((selector) => selector.trim() === ":root");
}

export function parseTheme(themeCss) {
  const withoutComments = stripComments(themeCss);
  const nonDarkCss = removeDarkBlocks(withoutComments);
  const hasDarkBlock = nonDarkCss !== withoutComments;
  const allDeclarations = parseDeclarations(withoutComments);
  const declarations = new Map();
  const themeInline = new Map();

  for (const block of collectTopLevelBlocks(nonDarkCss)) {
    const prelude = block.prelude;
    if (isRootPrelude(prelude)) {
      for (const [name, value] of parseDeclarations(directDeclarationsText(block.body))) {
        declarations.set(name, value);
      }
    } else if (/^@theme(?:\s+inline)?$/.test(prelude)) {
      const direct = parseDeclarations(directDeclarationsText(block.body));
      for (const [name, value] of direct) declarations.set(name, value);
      if (/^@theme\s+inline$/.test(prelude)) {
        for (const [name, value] of direct) themeInline.set(name, value);
      }
    }
  }

  const keyframes = new Set(
    [...nonDarkCss.matchAll(/@keyframes\s+([a-z0-9-]+)/gi)].map((match) => match[1])
  );
  return {
    css: withoutComments,
    nonDarkCss,
    allDeclarations,
    declarations,
    themeInline,
    keyframes,
    hasDarkBlock,
  };
}

function resolveVariables(input, declarations, seen) {
  let output = "";
  let index = 0;
  while (index < input.length) {
    const start = input.toLowerCase().indexOf("var(", index);
    if (start === -1) {
      output += input.slice(index);
      break;
    }
    output += input.slice(index, start);
    let depth = 0;
    let cursor = start + 3;
    for (; cursor < input.length; cursor += 1) {
      if (input[cursor] === "(") depth += 1;
      else if (input[cursor] === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    if (cursor >= input.length) throw new Error(`unterminated var() in ${input}`);
    const inner = input.slice(start + 4, cursor);
    let comma = -1;
    let innerDepth = 0;
    for (let i = 0; i < inner.length; i += 1) {
      if (inner[i] === "(") innerDepth += 1;
      else if (inner[i] === ")") innerDepth -= 1;
      else if (inner[i] === "," && innerDepth === 0) {
        comma = i;
        break;
      }
    }
    const ref = inner.slice(0, comma === -1 ? inner.length : comma).trim();
    const fallback = comma === -1 ? null : inner.slice(comma + 1).trim();
    if (!/^--[a-z0-9-]+$/i.test(ref)) {
      output += `var(${inner})`;
    } else if (declarations.has(ref)) {
      output += resolveValue(ref, declarations, new Set(seen));
    } else if (fallback !== null) {
      output += resolveVariables(fallback, declarations, seen);
    } else {
      throw new Error(`undefined token ${ref}`);
    }
    index = cursor + 1;
  }
  if (/var\(/i.test(output)) throw new Error(`unresolved var() in value: ${output}`);
  return output;
}

export function resolveValue(name, declarations, seen = new Set()) {
  if (seen.has(name)) throw new Error(`circular token reference at ${name}`);
  if (!declarations.has(name)) throw new Error(`undefined token ${name}`);
  const nextSeen = new Set(seen);
  nextSeen.add(name);
  return resolveVariables(declarations.get(name), declarations, nextSeen);
}

function parseHex(value) {
  const hex = value.trim();
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    return [1, 2, 3].map((i) => parseInt(hex[i] + hex[i], 16));
  }
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i + 1, i + 3), 16));
  }
  return null;
}

export function relativeLuminance([r, g, b]) {
  const channels = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(foreground, background) {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  if (!fg || !bg) throw new Error(`cannot compute contrast for ${foreground} on ${background}`);
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function walkFiles(directory, files, scanErrors) {
  let entries;
  try {
    entries = readdirSync(directory);
  } catch (error) {
    scanErrors.push(
      `cannot scan component directory ${directory}: ${error.code ?? error.message}`
    );
    return;
  }
  for (const entry of entries) {
    const full = path.join(directory, entry);
    let stats;
    try {
      stats = statSync(full);
    } catch (error) {
      scanErrors.push(`cannot stat ${full}: ${error.code ?? error.message}`);
      continue;
    }
    if (stats.isDirectory()) walkFiles(full, files, scanErrors);
    else if (/\.(?:css|js|jsx|ts|tsx|mjs|cjs)$/.test(entry)) files.push(full);
  }
}

function normalizeColorSuffix(suffix) {
  return suffix.replace(/^[trblxyse]-/, "");
}

export function scanComponents(roots, themePaths, parsed, manifest = {}) {
  const ignoredThemes = new Set(
    (Array.isArray(themePaths) ? themePaths : [themePaths]).map((value) => path.resolve(value))
  );
  const errors = [];
  const files = [];
  for (const root of roots) walkFiles(root, files, errors);
  const seen = new Set();
  const push = (message) => {
    if (!seen.has(message)) {
      seen.add(message);
      errors.push(message);
    }
  };

  for (const file of files) {
    const relative = path.relative(process.cwd(), file);
    if (ignoredThemes.has(path.resolve(file))) continue;
    const text = stripComments(readFileSync(file, "utf8"));
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      if (
        /#[0-9a-f]{3,8}\b/i.test(line) ||
        /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i.test(line) ||
        RAW_TAILWIND_PALETTE.test(line)
      ) {
        push(`raw color outside theme: ${relative}:${index + 1}`);
      }

      const referenced = new Set();
      for (const match of line.matchAll(/\bvar\(\s*--([a-z0-9-]+)/g)) referenced.add(match[1]);
      for (const match of line.matchAll(/\(--([a-z0-9-]+)\)/g)) referenced.add(match[1]);
      for (const token of referenced) {
        if (
          RUNTIME_TOKEN_PREFIXES.some((prefix) => token.startsWith(prefix)) ||
          RUNTIME_TOKEN_NAMES.has(token)
        ) {
          continue;
        }
        const name = `--${token}`;
        if (!parsed.declarations.has(name)) {
          push(`component references undefined token ${name}: ${relative}:${index + 1}`);
        }
      }

      for (const match of line.matchAll(COLOR_UTILITY)) {
        const utility = match[0];
        let suffix = match[1];
        if (suffix.startsWith("[") || suffix.startsWith("(") || /^\d/.test(suffix)) continue;
        if (/^(?:opacity|gradient|linear|radial|conic|clip|origin|repeat|size|position|blend)-/.test(suffix)) continue;
        if (suffix.startsWith("offset-")) suffix = suffix.slice("offset-".length);
        suffix = normalizeColorSuffix(suffix);
        if (/^\d/.test(suffix) || /^offset-\d+$/.test(suffix)) continue;
        if (IGNORED_UTILITY_SUFFIXES.has(suffix)) continue;
        const mapping = `--color-${suffix}`;
        if (
          utility.startsWith("text-") &&
          (manifest.decorativeOnlyTokens ?? []).some(
            (token) => token === mapping || token === `--${suffix}`
          )
        ) {
          push(
            `decorative-only token ${suffix} cannot be used for text utility ${utility}: ${relative}:${index + 1}`
          );
          continue;
        }
        if (!parsed.themeInline.has(mapping)) {
          push(
            `component consumes color utility ${utility} without @theme inline mapping ${mapping}: ${relative}:${index + 1}`
          );
          continue;
        }
        const value = parsed.themeInline.get(mapping).trim();
        const targetMatch = /^var\((--[a-z0-9-]+)\)$/.exec(value);
        if (!targetMatch) {
          push(`mapping ${mapping} must be exactly var(--token): ${relative}:${index + 1}`);
        } else if (!parsed.declarations.has(targetMatch[1])) {
          push(
            `component consumes ${utility} but ${mapping} targets undefined token ${targetMatch[1]}: ${relative}:${index + 1}`
          );
        }
      }
    });
  }
  return errors;
}

export function scanRawColors(roots, themePaths) {
  const errors = [];
  const ignoredThemes = new Set(
    (Array.isArray(themePaths) ? themePaths : [themePaths]).map((value) => path.resolve(value))
  );
  const files = [];
  for (const root of roots) walkFiles(root, files, errors);
  for (const file of files) {
    if (ignoredThemes.has(path.resolve(file))) continue;
    const text = stripComments(readFileSync(file, "utf8"));
    text.split("\n").forEach((line, index) => {
      const hasRawColor =
        /#[0-9a-f]{3,8}\b/i.test(line) ||
        /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i.test(line) ||
        RAW_TAILWIND_PALETTE.test(line);
      if (hasRawColor) {
        errors.push(`raw color outside theme: ${path.relative(process.cwd(), file)}:${index + 1}`);
      }
    });
  }
  return errors;
}

export function checkTheme(options = {}) {
  const themePath = options.themePath ?? defaults.themePath;
  const manifestPath = options.manifestPath ?? defaults.manifestPath;
  const componentRoots = options.componentRoots ?? defaults.componentRoots;
  const manifest = options.manifest ?? JSON.parse(readFileSync(manifestPath, "utf8"));
  const parsed = parseTheme(readFileSync(themePath, "utf8"));
  const errors = [];

  if (manifest.lightOnly?.included === false && parsed.hasDarkBlock) {
    errors.push("theme must remain light-only: a .dark block is not allowed");
  }

  for (const token of manifest.requiredTokens ?? []) {
    const name = `--${token}`;
    if (!parsed.declarations.has(name)) {
      if (parsed.allDeclarations.has(name) && parsed.hasDarkBlock) {
        errors.push(`required token ${name} is declared only inside a dark block`);
      } else if (parsed.allDeclarations.has(name)) {
        errors.push(`required token ${name} is not in baseline :root/@theme scope`);
      } else {
        errors.push(`missing required token ${name}`);
      }
      continue;
    }
    try {
      resolveValue(name, parsed.declarations);
    } catch (error) {
      errors.push(`required token ${name} cannot resolve: ${error.message}`);
    }
  }

  for (const [mapping, target] of Object.entries(manifest.requiredThemeMappings ?? {})) {
    if (!parsed.themeInline.has(mapping)) {
      errors.push(`missing required @theme inline mapping ${mapping}`);
      continue;
    }
    const value = parsed.themeInline.get(mapping).trim();
    if (value !== `var(${target})`) {
      errors.push(`${mapping} must map to var(${target}), found ${value}`);
    }
    if (!parsed.declarations.has(target)) {
      errors.push(`${mapping} points to undeclared token ${target}`);
    }
  }

  for (const name of manifest.requiredKeyframes ?? []) {
    if (!parsed.keyframes.has(name)) errors.push(`missing required keyframes ${name}`);
  }

  for (const pair of manifest.requiredContrastPairs ?? []) {
    try {
      const foreground = resolveValue(pair.foreground, parsed.declarations);
      const background = resolveValue(pair.background, parsed.declarations);
      const ratio = contrastRatio(foreground, background);
      const min = pair.min ?? 4.5;
      if (ratio < min) {
        errors.push(
          `contrast ${pair.foreground} on ${pair.background} is ${ratio.toFixed(2)}:1 (minimum ${min}:1)`
        );
      }
    } catch (error) {
      errors.push(`contrast ${pair.foreground} on ${pair.background}: ${error.message}`);
    }
  }

  errors.push(...scanComponents(componentRoots, [themePath, defaults.themePath], parsed, manifest));

  return {
    errors,
    summary: {
      requiredTokens: manifest.requiredTokens?.length ?? 0,
      requiredMappings: Object.keys(manifest.requiredThemeMappings ?? {}).length,
      contrastPairs: manifest.requiredContrastPairs?.length ?? 0,
      keyframes: manifest.requiredKeyframes?.length ?? 0,
      pinnedCommit: manifest.source?.shortCommit ?? "unknown",
    },
  };
}

function parseArgs(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--theme") options.themePath = path.resolve(argv[++i]);
    else if (arg === "--manifest") options.manifestPath = path.resolve(argv[++i]);
    else if (arg === "--components") options.componentRoots = [path.resolve(argv[++i])];
    else if (arg === "--help") {
      console.log("Usage: check-token-parity.mjs [--theme file] [--manifest file] [--components dir]");
      process.exit(0);
    }
  }
  return options;
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (invokedDirectly) {
  const result = checkTheme(parseArgs(process.argv.slice(2)));
  if (result.errors.length > 0) {
    console.error(
      `[token-parity] ${result.errors.length} failure(s) against ACME ${result.summary.pinnedCommit}:`
    );
    for (const error of result.errors) console.error(`  ✗ ${error}`);
    process.exitCode = 1;
  } else {
    console.log(
      `[token-parity] OK against ACME ${result.summary.pinnedCommit}: ` +
        `${result.summary.requiredTokens} tokens, ${result.summary.requiredMappings} mappings, ` +
        `${result.summary.keyframes} keyframes, ${result.summary.contrastPairs} contrast pairs`
    );
  }
}
