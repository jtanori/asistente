import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/legal-document-page";
import { legalPageMetadata, loadPublicLegalDocument } from "@/lib/legal-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata("privacy-policy");
}

export default async function PrivacyPolicyPage() {
  const doc = await loadPublicLegalDocument("privacy-policy");
  return <LegalDocumentPage docKey="privacy-policy" {...doc} />;
}
