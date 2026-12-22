import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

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
