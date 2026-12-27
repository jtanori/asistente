#!/usr/bin/env node
/**
 * Token-parity gate for the canonical Wasistant consumer theme (@ab/ui).
 *
 * It verifies the pinned ACME contract manifest against packages/ui/src/theme.css:
 * - required semantic tokens are declared outside the .dark block (light-only);
 * - required @theme inline mappings exist and point at declared tokens;
 * - required keyframes exist;
 * - required foreground/background pairs meet WCAG contrast thresholds;
 * - installed/wrapped component files do not use raw colors outside the theme.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, "..");
const defaults = {
  themePath: path.join(packageRoot, "src/theme.css"),
  manifestPath: path.join(packageRoot, "acme-contract.json"),
  componentRoots: [path.join(packageRoot, "src")],
};

export function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Remove balanced blocks whose selector contains `.dark`. */
export function removeDarkBlocks(css) {
  let output = "";
  let index = 0;
  const darkRegex = /(^|[\s,}])\.dark\b[^{}]*\{/g;
  while (index < css.length) {
    darkRegex.lastIndex = index;
    const match = darkRegex.exec(css);
    if (!match) {
      output += css.slice(index);
      break;
    }
    const braceStart = css.indexOf("{", match.index + match[0].length - 1);
    output += css.slice(index, match.index + (match[1] ? match[1].length : 0));
    let depth = 0;
    let cursor = braceStart;
    for (; cursor < css.length; cursor += 1) {
      if (css[cursor] === "{") depth += 1;
      else if (css[cursor] === "}") {
        depth -= 1;
        if (depth === 0) {
          cursor += 1;
          break;
        }
      }
    }
    index = cursor;
  }
  return output;
}

export function findBalancedBlock(css, markerRegex) {
  const match = markerRegex.exec(css);
  if (!match) return null;
  const start = css.indexOf("{", match.index);
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(start + 1, i);
    }
  }
  return null;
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

export function parseTheme(themeCss) {
  const withoutComments = stripComments(themeCss);
  const hasDarkBlock = /(^|[\s,}])\.dark\b[^{}]*\{/.test(withoutComments);
  const nonDarkCss = removeDarkBlocks(withoutComments);
  const allDeclarations = parseDeclarations(withoutComments);
  const declarations = parseDeclarations(nonDarkCss);
  const themeInlineBlock = findBalancedBlock(nonDarkCss, /@theme\s+inline\s*\{/);
  const themeInline = parseDeclarations(themeInlineBlock ?? "");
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

export function resolveValue(name, declarations, seen = new Set()) {
  if (seen.has(name)) throw new Error(`circular token reference at ${name}`);
  if (!declarations.has(name)) throw new Error(`undefined token ${name}`);
  seen.add(name);
  const raw = declarations.get(name);
  const resolved = raw.replace(/var\((--[a-z0-9-]+)\)/gi, (_, ref) =>
    resolveValue(ref, declarations, new Set(seen))
  );
  return resolved;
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

function walkFiles(directory, files = []) {
  let entries;
  try {
    entries = readdirSync(directory);
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) walkFiles(full, files);
    else if (/\.(?:css|js|jsx|ts|tsx|mjs|cjs)$/.test(entry)) files.push(full);
  }
  return files;
}

export function scanRawColors(roots, themePaths) {
  const ignoredThemes = new Set(
    (Array.isArray(themePaths) ? themePaths : [themePaths]).map((value) => path.resolve(value))
  );
  const errors = [];
  const files = roots.flatMap((root) => walkFiles(root));
  for (const file of files) {
    if (ignoredThemes.has(path.resolve(file))) continue;
    const text = stripComments(readFileSync(file, "utf8"));
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      const hasRawColor =
        /#[0-9a-f]{3,8}\b/i.test(line) ||
        /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i.test(line) ||
        /\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to|divide|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-\d{2,3})?(?:\/\d+)?\b/.test(
          line
        );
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
      if (parsed.allDeclarations.has(name)) {
        errors.push(`required token ${name} is declared only inside a dark block`);
      } else {
        errors.push(`missing required token ${name}`);
      }
    }
  }

  for (const [mapping, target] of Object.entries(manifest.requiredThemeMappings ?? {})) {
    if (!parsed.themeInline.has(mapping)) {
      errors.push(`missing required @theme inline mapping ${mapping}`);
      continue;
    }
    const value = parsed.themeInline.get(mapping);
    if (!new RegExp(`var\\(${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)`).test(value)) {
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

  errors.push(...scanRawColors(componentRoots, [themePath, defaults.themePath]));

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
    console.error(`[token-parity] ${result.errors.length} failure(s) against ACME ${result.summary.pinnedCommit}:`);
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
