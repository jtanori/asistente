import { LegalBody } from "@/components/legal-body";
import { LegalDocumentView } from "@/components/legal-document-view";
import { renderLegalTokens } from "@/lib/legal-format";
import type { LegalDocSlug } from "@/lib/legal-format";
import type { PublicLegalDocumentData } from "@/lib/legal-server";

export function LegalDocumentPage({
  docKey,
  status,
  settings,
  es,
  en,
}: { docKey: LegalDocSlug } & PublicLegalDocumentData) {
  return (
    <LegalDocumentView
      docKey={docKey}
      status={status}
      settings={settings}
      esContent={
        es ? (
          <LegalBody
            variant="acme"
            body={renderLegalTokens(es, settings, "es")}
          />
        ) : undefined
      }
      enContent={
        en ? (
          <LegalBody
            variant="acme"
            body={renderLegalTokens(en, settings, "en")}
          />
        ) : undefined
      }
    />
  );
}
