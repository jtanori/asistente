import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal-document-view";
import { legalPageMetadata, loadPublicLegalDocument } from "@/lib/legal-server";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return legalPageMetadata("privacy-policy");
}

export default async function PrivacyPolicyPage() {
  const doc = await loadPublicLegalDocument("privacy-policy");
  return <LegalDocumentView heading="Aviso de privacidad" {...doc} />;
}
