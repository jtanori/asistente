export { tenantConfigSchema } from "./schema.ts";
export * from "./verticals.ts";
export * from "./safety.ts";
export type { TenantConfig } from "./schema.ts";
export { validateDraftConfig, validatePublishConfig } from "./validate.ts";
export type { ConfigIssue, ValidationResult } from "./validate.ts";
export {
  LEGAL_DOC_SLUGS,
  LEGAL_LOCALES,
  LEGAL_SETTING_KEYS,
  legalContentSchema,
  legalContentPatchSchema,
  legalDocumentBodiesSchema,
  legalDocumentsSchema,
  legalSettingsSchema,
  extractLegalPlaceholders,
  analyzeLegalContent,
} from "./legal.ts";
export type {
  LegalDocSlug,
  LegalLocale,
  LegalSettingKey,
  LegalSettings,
  LegalDocumentBodies,
  LegalDocuments,
  LegalContent,
  LegalContentPatch,
  LegalContentAnalysis,
} from "./legal.ts";
