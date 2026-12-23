import { z } from "zod";

export const LEGAL_DOC_SLUGS = ["privacy-policy", "terms", "data-rights"] as const;
export type LegalDocSlug = (typeof LEGAL_DOC_SLUGS)[number];

export const LEGAL_LOCALES = ["es", "en"] as const;
export type LegalLocale = (typeof LEGAL_LOCALES)[number];

export const LEGAL_SETTING_KEYS = [
  "entityName",
  "address",
  "websiteUrl",
  "arcoEmail",
  "arcoFormUrl",
  "arcoAddress",
  "privacyPhone",
  "dpoName",
  "dpoEmail",
  "dpoPhone",
  "noticeUrl",
  "lastUpdated",
  "internationalTransferDetails",
] as const;

export type LegalSettingKey = (typeof LEGAL_SETTING_KEYS)[number];

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalEmail = z.union([z.literal(""), z.string().trim().email()]).optional();
const optionalUrl = z.union([z.literal(""), z.string().trim().url()]).optional();
const isoCalendarDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    if (!year || !month || !day) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "must be a valid calendar date");

const optionalDate = z.union([z.literal(""), isoCalendarDate]).optional();

export const legalSettingsSchema = z
  .object({
    entityName: optionalText(200),
    address: optionalText(300),
    websiteUrl: optionalUrl,
    arcoEmail: optionalEmail,
    arcoFormUrl: optionalUrl,
    arcoAddress: optionalText(300),
    privacyPhone: optionalText(50),
    dpoName: optionalText(200),
    dpoEmail: optionalEmail,
    dpoPhone: optionalText(50),
    noticeUrl: optionalUrl,
    lastUpdated: optionalDate,
    internationalTransferDetails: optionalText(2000),
  })
  .strict();

export type LegalSettings = z.infer<typeof legalSettingsSchema>;

const optionalBody = z.string().max(100_000).nullable().optional();

export const legalDocumentBodiesSchema = z
  .object({
    es: optionalBody,
    en: optionalBody,
  })
  .strict();

export type LegalDocumentBodies = z.infer<typeof legalDocumentBodiesSchema>;

export const legalDocumentsSchema = z
  .object({
    "privacy-policy": legalDocumentBodiesSchema.optional(),
    terms: legalDocumentBodiesSchema.optional(),
    "data-rights": legalDocumentBodiesSchema.optional(),
  })
  .strict();

export type LegalDocuments = z.infer<typeof legalDocumentsSchema>;

export const legalContentSchema = z
  .object({
    settings: legalSettingsSchema.default({}),
    documents: legalDocumentsSchema.default({}),
  })
  .strict();

export type LegalContent = z.infer<typeof legalContentSchema>;

export const legalContentPatchSchema = z
  .object({
    settings: legalSettingsSchema.optional(),
    documents: legalDocumentsSchema.optional(),
  })
  .strict();

export type LegalContentPatch = z.infer<typeof legalContentPatchSchema>;

const PLACEHOLDER_PATTERN = /\{\{\s*legal\.([a-zA-Z0-9_]+)\s*\}\}/g;
const KNOWN_KEYS = new Set<string>(LEGAL_SETTING_KEYS);

export function extractLegalPlaceholders(markdown: string): string[] {
  const keys = new Set<string>();
  for (const match of markdown.matchAll(PLACEHOLDER_PATTERN)) {
    const key = match[1];
    if (key) keys.add(key);
  }
  return [...keys];
}

export interface LegalContentAnalysis {
  unknown: Array<{ slug: LegalDocSlug; locale: LegalLocale; key: string }>;
  unresolved: Array<{ slug: LegalDocSlug; locale: LegalLocale; key: string }>;
  missingDocuments: LegalDocSlug[];
}

export function analyzeLegalContent(content: LegalContent): LegalContentAnalysis {
  const unknown: LegalContentAnalysis["unknown"] = [];
  const unresolved: LegalContentAnalysis["unresolved"] = [];
  const missingDocuments: LegalDocSlug[] = [];

  for (const slug of LEGAL_DOC_SLUGS) {
    let hasBody = false;
    const doc = content.documents[slug];
    for (const locale of LEGAL_LOCALES) {
      const body = doc?.[locale];
      if (typeof body !== "string" || body.trim().length === 0) continue;
      hasBody = true;
      for (const key of extractLegalPlaceholders(body)) {
        if (!KNOWN_KEYS.has(key)) {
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
