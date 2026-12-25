"use client";

import { LegalBody } from "@/components/legal-body";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";
import { renderLegalTokens } from "@/lib/legal-format";
import type { LegalLocale, LegalSettings, LegalStatus } from "@/lib/legal-format";

function LanguageSection({
  heading,
  body,
  settings,
  locale,
}: {
  heading: string;
  body: string;
  settings: LegalSettings;
  locale: LegalLocale;
}) {
  const rendered = renderLegalTokens(body, settings, locale);
  return (
    <>
      <h2 className="section-title">{heading}</h2>
      <LegalBody body={rendered} />
    </>
  );
}

export type LegalDocKey = "privacy-policy" | "terms" | "data-rights";

const HEADING_KEYS: Record<LegalDocKey, MessageKey> = {
  "privacy-policy": "legal.privacy.heading",
  terms: "legal.terms.heading",
  "data-rights": "legal.dataRights.heading",
};

export function LegalDocumentView({
  docKey,
  status,
  settings,
  es,
  en,
}: {
  docKey: LegalDocKey;
  status: LegalStatus;
  settings: LegalSettings;
  es?: string;
  en?: string;
}) {
  const { t } = useI18n();
  return (
    <article className="stack legal-doc">
      <h1 className="page-title">{t(HEADING_KEYS[docKey])}</h1>
      {status !== "approved" ? (
        <p className="muted">
          <strong>{t("legal.draftNotice")}</strong>
        </p>
      ) : null}
      {es ? (
        <LanguageSection
          heading={t("legal.spanishSection")}
          body={es}
          settings={settings}
          locale="es"
        />
      ) : null}
      {en ? (
        <div lang="en">
          <LanguageSection
            heading={t("legal.englishSection")}
            body={en}
            settings={settings}
            locale="en"
          />
        </div>
      ) : null}
    </article>
  );
}
