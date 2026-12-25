import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { LEGAL_DOC_SLUGS, LEGAL_SETTING_FIELDS } from "./legal-format";
import type { LegalContent, LegalSettingKey, LegalSettings } from "./legal-format";

export type LegalStatus = "draft" | "approved";

export interface LegalDoc {
  title: string;
  description: string;
  status: LegalStatus;
  body: string;
}

function parseFrontmatter(source: string, fileName: string): LegalDoc {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!match) {
    throw new Error(`Legal doc ${fileName} is missing frontmatter`);
  }
  const fields: Record<string, string> = {};
  for (const line of (match[1] ?? "").split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx < 1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    fields[key] = value;
  }
  const title = fields.title;
  const description = fields.description;
  const status = fields.status === "approved" ? "approved" : "draft";
  if (!title || !description) {
    throw new Error(`Legal doc ${fileName} requires title and description frontmatter`);
  }
  return { title, description, status, body: (match[2] ?? "").trim() };
}

function resolveDocsDir(): string {
  const candidates = [
    process.env.LEGAL_DOCS_DIR?.trim(),
    path.join(process.cwd(), "docs", "security", "public"),
    path.join(process.cwd(), "..", "..", "docs", "security", "public"),
    path.join(process.cwd(), "..", "docs", "security", "public"),
    "/app/docs/security/public",
  ].filter((value): value is string => Boolean(value));

  for (const dir of candidates) {
    if (existsSync(path.join(dir, "privacy-policy.md"))) return dir;
  }
  throw new Error(
    `Legal docs directory not found. Checked: ${candidates.join(", ")}. Set LEGAL_DOCS_DIR.`,
  );
}

export function loadLegalDoc(fileName: string): LegalDoc {
  const fullPath = path.join(resolveDocsDir(), fileName);
  if (!existsSync(fullPath)) {
    throw new Error(`Legal doc not found: ${fullPath}`);
  }
  return parseFrontmatter(readFileSync(fullPath, "utf8"), fileName);
}

export function tryLoadLegalDoc(fileName: string): LegalDoc | null {
  try {
    return loadLegalDoc(fileName);
  } catch {
    return null;
  }
}

export function splitBilingualBody(body: string): { es?: string; en?: string } {
  const match = /^## English\s*$/m.exec(body);
  if (!match || match.index === undefined) {
    const es = body.replace(/^## Español\s*$/m, "").trim();
    return es ? { es } : {};
  }
  const es = body
    .slice(0, match.index)
    .replace(/^## Español\s*$/m, "")
    .trim();
  const en = body.slice(match.index + match[0].length).trim();
  return {
    ...(es ? { es } : {}),
    ...(en ? { en } : {}),
  };
}

function loadSeedLegalSettings(): LegalSettings {
  const fullPath = path.join(resolveDocsDir(), "settings.json");
  if (!existsSync(fullPath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(fullPath, "utf8")) as Record<string, unknown>;
    const allowed = new Set<string>(LEGAL_SETTING_FIELDS.map((field) => field.key));
    const settings: LegalSettings = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (allowed.has(key) && typeof value === "string" && value.trim().length > 0) {
        settings[key as LegalSettingKey] = value;
      }
    }
    return settings;
  } catch {
    return {};
  }
}

/** Seed/fallback content from docs/security/public/*.md and settings.json. */
export function loadSeedLegalContent(): LegalContent {
  const documents: LegalContent["documents"] = {};
  for (const slug of LEGAL_DOC_SLUGS) {
    try {
      const doc = loadLegalDoc(`${slug}.md`);
      documents[slug] = splitBilingualBody(doc.body);
    } catch {
      // Missing optional fallback file: omit this document.
    }
  }
  return { settings: loadSeedLegalSettings(), documents };
}
