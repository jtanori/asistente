import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal-document-view";
import { legalPageMetadata, loadPublicLegalDocument } from "@/lib/legal-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata("data-rights");
}

export default async function DataRightsPage() {
  const doc = await loadPublicLegalDocument("data-rights");
  return <LegalDocumentView heading="Tus derechos" {...doc} />;
}
