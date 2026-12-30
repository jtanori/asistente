import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/legal-document-page";
import { legalPageMetadata, loadPublicLegalDocument } from "@/lib/legal-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata("data-rights");
}

export default async function DataRightsPage() {
  const doc = await loadPublicLegalDocument("data-rights");
  return <LegalDocumentPage docKey="data-rights" {...doc} />;
}
