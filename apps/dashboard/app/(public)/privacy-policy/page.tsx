import type { Metadata } from "next";
import { LegalBody } from "@/components/legal-body";
import { loadLegalDoc } from "@/lib/legal-docs";

const FILE = "privacy-policy.md";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const doc = loadLegalDoc(FILE);
  return { title: doc.title, description: doc.description };
}

export default function PrivacyPolicyPage() {
  const doc = loadLegalDoc(FILE);
  return (
    <article className="stack legal-doc">
      {doc.status === "draft" ? (
        <p className="muted">
          <strong>DRAFT — requiere revisión legal antes de usarse con clientes reales.</strong>
        </p>
      ) : null}
      <h1 className="page-title">Aviso de privacidad</h1>
      <LegalBody body={doc.body} />
    </article>
  );
}
