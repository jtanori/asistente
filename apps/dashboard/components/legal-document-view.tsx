import { LegalBody } from "@/components/legal-body";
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

export function LegalDocumentView({
  heading,
  status,
  settings,
  es,
  en,
}: {
  heading: string;
  status: LegalStatus;
  settings: LegalSettings;
  es?: string;
  en?: string;
}) {
  return (
    <article className="stack legal-doc">
      <h1 className="page-title">{heading}</h1>
      {status !== "approved" ? (
        <p className="muted">
          <strong>DRAFT — requiere revisión legal antes de usarse con clientes reales.</strong>
        </p>
      ) : null}
      {es ? (
        <LanguageSection heading="Español" body={es} settings={settings} locale="es" />
      ) : null}
      {en ? (
        <div lang="en">
          <LanguageSection heading="English" body={en} settings={settings} locale="en" />
        </div>
      ) : null}
    </article>
  );
}
