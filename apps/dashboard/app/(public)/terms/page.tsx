import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal-document-view";
import { legalPageMetadata, loadPublicLegalDocument } from "@/lib/legal-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata("terms");
}

export default async function TermsPage() {
  const doc = await loadPublicLegalDocument("terms");
  return <LegalDocumentView heading="Términos del servicio" {...doc} />;
}
