import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/legal-document-page";
import { legalPageMetadata, loadPublicLegalDocument } from "@/lib/legal-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata("terms");
}

export default async function TermsPage() {
  const doc = await loadPublicLegalDocument("terms");
  return <LegalDocumentPage docKey="terms" {...doc} />;
}
