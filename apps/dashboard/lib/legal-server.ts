import type { Metadata } from "next";
import { loadSeedLegalContent, tryLoadLegalDoc } from "./legal-docs";
import type {
  LegalContent,
  LegalDocSlug,
  LegalSettings,
  LegalStatus,
} from "./legal-format";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3001";

interface PublicLegalResponse {
  content: LegalContent;
  status: LegalStatus;
}

async function fetchPublicLegal(): Promise<PublicLegalResponse | null> {
  try {
    const response = await fetch(`${API_BASE}/api/public/legal`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<PublicLegalResponse> | null;
    if (!data?.content || !data.status) return null;
    return { content: data.content, status: data.status };
  } catch {
    return null;
  }
}

export interface PublicLegalDocumentData {
  status: LegalStatus;
  settings: LegalSettings;
  es?: string;
  en?: string;
}

export async function loadPublicLegalDocument(slug: LegalDocSlug): Promise<PublicLegalDocumentData> {
  const remote = await fetchPublicLegal();
  const seedContent = loadSeedLegalContent();
  const content = remote?.content ?? seedContent;
  const status: LegalStatus =
    remote?.status ?? tryLoadLegalDoc(`${slug}.md`)?.status ?? "draft";
  const doc = content.documents[slug];
  const hasBody = Boolean(doc?.es?.trim() || doc?.en?.trim());
  const effectiveDoc = hasBody ? doc : seedContent.documents[slug];

  return {
    status,
    settings: content.settings ?? {},
    ...(effectiveDoc?.es?.trim() ? { es: effectiveDoc.es } : {}),
    ...(effectiveDoc?.en?.trim() ? { en: effectiveDoc.en } : {}),
  };
}

const META: Record<LegalDocSlug, { title: string; description: string }> = {
  "privacy-policy": {
    title: "Aviso de privacidad — Wasistant",
    description:
      "Aviso de privacidad integral sobre los datos personales tratados por los servicios de mensajería automatizada de Wasistant.",
  },
  terms: {
    title: "Términos del servicio — Wasistant",
    description: "Condiciones de uso del asistente automático de Wasistant.",
  },
  "data-rights": {
    title: "Tus derechos (ARCO) — Wasistant",
    description:
      "Cómo ejercer tus derechos de acceso, rectificación, cancelación y oposición sobre tus datos personales.",
  },
};

export function legalPageMetadata(slug: LegalDocSlug): Metadata {
  return { ...META[slug] };
}
