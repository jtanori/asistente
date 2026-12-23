import { eq } from "drizzle-orm";
import {
  legalContentSchema,
  legalDocumentsSchema,
  LEGAL_DOC_SLUGS,
  LEGAL_LOCALES,
} from "@ab/config";
import type { LegalContent, LegalContentPatch, LegalDocuments } from "@ab/config";
import { legalContent } from "@ab/database";
import type { Db } from "@ab/database";

export const LEGAL_ROW_ID = "default";

export interface LegalContentRow {
  id: string;
  content: unknown;
  status: "draft" | "approved";
  approvalMode: string | null;
  approvedAt: Date | null;
  approvedBy: string | null;
  updatedAt: Date;
  updatedBy: string | null;
}

export async function getLegalContentRow(db: Db): Promise<LegalContentRow | null> {
  const rows = await db
    .select({
      id: legalContent.id,
      content: legalContent.content,
      status: legalContent.status,
      approvalMode: legalContent.approvalMode,
      approvedAt: legalContent.approvedAt,
      approvedBy: legalContent.approvedBy,
      updatedAt: legalContent.updatedAt,
      updatedBy: legalContent.updatedBy,
    })
    .from(legalContent)
    .where(eq(legalContent.id, LEGAL_ROW_ID))
    .limit(1);
  return (rows[0] as LegalContentRow | undefined) ?? null;
}

/** Parses stored JSON safely; malformed content falls back to empty draft data. */
export function parseStoredLegalContent(raw: unknown): LegalContent {
  const parsed = legalContentSchema.safeParse(raw);
  return parsed.success ? parsed.data : { settings: {}, documents: {} };
}

export function mergeLegalContent(
  existing: LegalContent | null,
  patch: LegalContentPatch,
): LegalContent {
  const base: LegalContent = existing ?? { settings: {}, documents: {} };
  const settings = patch.settings
    ? { ...base.settings, ...patch.settings }
    : { ...base.settings };

  const documents: LegalDocuments = { ...base.documents };
  if (patch.documents) {
    for (const slug of LEGAL_DOC_SLUGS) {
      const incoming = patch.documents[slug];
      if (!incoming) continue;
      const current = documents[slug] ?? {};
      const next = { ...current };
      for (const locale of LEGAL_LOCALES) {
        if (incoming[locale] !== undefined) next[locale] = incoming[locale];
      }
      documents[slug] = legalDocumentsSchema.shape[slug].parse(next);
    }
  }

  return { settings, documents };
}
