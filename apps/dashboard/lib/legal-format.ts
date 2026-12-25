import { translate, type MessageKey } from "./i18n";

export const LEGAL_DOC_SLUGS = ["privacy-policy", "terms", "data-rights"] as const;
export type LegalDocSlug = (typeof LEGAL_DOC_SLUGS)[number];

export const LEGAL_LOCALES = ["es", "en"] as const;
export type LegalLocale = (typeof LEGAL_LOCALES)[number];

export type LegalSettingKey =
  | "entityName"
  | "address"
  | "websiteUrl"
  | "arcoEmail"
  | "arcoFormUrl"
  | "arcoAddress"
  | "privacyPhone"
  | "dpoName"
  | "dpoEmail"
  | "dpoPhone"
  | "noticeUrl"
  | "lastUpdated"
  | "internationalTransferDetails";

export type LegalSettings = Partial<Record<LegalSettingKey, string>>;

export interface LegalDocumentBodies {
  es?: string | null;
  en?: string | null;
}

export type LegalDocuments = Partial<Record<LegalDocSlug, LegalDocumentBodies>>;

export interface LegalContent {
  settings: LegalSettings;
  documents: LegalDocuments;
}

export type LegalStatus = "draft" | "approved";

export interface LegalAnalysis {
  unknown: Array<{ slug: LegalDocSlug; locale: LegalLocale; key: string }>;
  unresolved: Array<{ slug: LegalDocSlug; locale: LegalLocale; key: string }>;
  missingDocuments: LegalDocSlug[];
}

export const LEGAL_SETTING_FIELDS: ReadonlyArray<{
  key: LegalSettingKey;
  labelKey: MessageKey;
  type?: "text" | "date" | "textarea";
}> = [
  { key: "entityName", labelKey: "legal.field.entityName" },
  { key: "address", labelKey: "legal.field.address" },
  { key: "websiteUrl", labelKey: "legal.field.websiteUrl" },
  { key: "arcoEmail", labelKey: "legal.field.arcoEmail" },
  { key: "arcoFormUrl", labelKey: "legal.field.arcoFormUrl" },
  { key: "arcoAddress", labelKey: "legal.field.arcoAddress" },
  { key: "privacyPhone", labelKey: "legal.field.privacyPhone" },
  { key: "dpoName", labelKey: "legal.field.dpoName" },
  { key: "dpoEmail", labelKey: "legal.field.dpoEmail" },
  { key: "dpoPhone", labelKey: "legal.field.dpoPhone" },
  { key: "noticeUrl", labelKey: "legal.field.noticeUrl" },
  { key: "lastUpdated", labelKey: "legal.field.lastUpdated", type: "date" },
  { key: "internationalTransferDetails", labelKey: "legal.field.internationalTransferDetails", type: "textarea" },
];

export const LEGAL_DOC_LABEL_KEYS: Record<LegalDocSlug, MessageKey> = {
  "privacy-policy": "link.privacy",
  terms: "link.terms",
  "data-rights": "link.dataRights",
};

const KEY_SET = new Set<string>(LEGAL_SETTING_FIELDS.map((field) => field.key));
const PLACEHOLDER_PATTERN = /\{\{\s*legal\.([a-zA-Z0-9_]+)\s*\}\}/g;

export function extractLegalPlaceholderKeys(markdown: string): string[] {
  const keys = new Set<string>();
  for (const match of markdown.matchAll(PLACEHOLDER_PATTERN)) {
    const key = match[1];
    if (key) keys.add(key);
  }
  return [...keys];
}

export function escapeMarkdownValue(value: string): string {
  return value.replace(/([\\`*_{}[\]()#|>!])/g, "\\$1");
}

export function formatLegalDate(value: string, locale: LegalLocale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "es" ? "es-MX" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function renderLegalTokens(
  markdown: string,
  settings: LegalSettings,
  locale: LegalLocale,
): string {
  return markdown.replace(PLACEHOLDER_PATTERN, (_full, rawKey: string) => {
    const key = rawKey as LegalSettingKey;
    const value = settings[key];
    if (typeof value !== "string" || value.trim().length === 0) {
      return `[${translate(locale, "legal.pendingPlaceholder")}: ${rawKey}]`;
    }
    const trimmed = value.trim();
    if (rawKey === "lastUpdated") {
      return escapeMarkdownValue(formatLegalDate(trimmed, locale));
    }
    return escapeMarkdownValue(trimmed);
  });
}

export function analyzeLegalContent(content: LegalContent): LegalAnalysis {
  const unknown: LegalAnalysis["unknown"] = [];
  const unresolved: LegalAnalysis["unresolved"] = [];
  const missingDocuments: LegalDocSlug[] = [];

  for (const slug of LEGAL_DOC_SLUGS) {
    const doc = content.documents[slug];
    let hasBody = false;
    for (const locale of LEGAL_LOCALES) {
      const body = doc?.[locale];
      if (typeof body !== "string" || body.trim().length === 0) continue;
      hasBody = true;
      for (const key of extractLegalPlaceholderKeys(body)) {
        if (!KEY_SET.has(key)) {
          unknown.push({ slug, locale, key });
          continue;
        }
        const value = content.settings[key as LegalSettingKey];
        if (typeof value !== "string" || value.trim().length === 0) {
          unresolved.push({ slug, locale, key });
        }
      }
    }
    if (!hasBody) missingDocuments.push(slug);
  }

  return { unknown, unresolved, missingDocuments };
}
