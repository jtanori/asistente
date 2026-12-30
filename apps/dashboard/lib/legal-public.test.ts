import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LegalDocumentPage } from "@/components/legal-document-page";
import { I18nProvider } from "@/components/i18n-provider";
import { loadSeedLegalContent } from "./legal-docs";
import { legalPageMetadata, loadPublicLegalDocument } from "./legal-server";

function renderLegalHtml(
  props: ComponentProps<typeof LegalDocumentPage>,
): string {
  return renderToStaticMarkup(
    createElement(
      I18nProvider,
      null,
      createElement(LegalDocumentPage, props),
    ),
  );
}

describe("public legal document rendering", () => {
  const seed = loadSeedLegalContent();
  const privacy = seed.documents["privacy-policy"];
  const dataRights = seed.documents["data-rights"];

  it("renders approved privacy content through ACME public pages with ES/EN sections", () => {
    const html = renderLegalHtml({
      docKey: "privacy-policy",
      status: "approved",
      settings: seed.settings,
      es: privacy?.es ?? "",
      en: privacy?.en ?? "",
    });

    expect(html).toContain('data-slot="public-pages"');
    expect(html).toContain('data-slot="public-page"');
    expect(html).toContain('aria-label="Páginas públicas"');
    expect(html).toContain("Aviso de privacidad");
    expect(html).toContain("Actualizado:");
    expect(html).toContain('href="/privacy-policy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/data-rights"');
    expect(html).toContain('lang="es"');
    expect(html).toContain('lang="en"');
    expect(html).toContain("English");
    expect(html).toContain("AVISO DE PRIVACIDAD");
    expect(html).not.toContain("data-legal-draft");
  });

  it("keeps markdown rendering out of the public legal client view bundle", () => {
    const source = readFileSync(
      fileURLToPath(
        new URL("../components/legal-document-view.tsx", import.meta.url),
      ),
      "utf8",
    );
    expect(source).not.toContain('from "@/components/legal-body"');
    expect(source).not.toContain("react-markdown");
    expect(source).not.toContain("renderLegalTokens");
    expect(source).not.toContain("LegalBody");
  });

  it("renders DRAFT status as an ACME Alert", () => {
    const html = renderLegalHtml({
      docKey: "privacy-policy",
      status: "draft",
      settings: seed.settings,
      es: privacy?.es ?? "",
      en: privacy?.en ?? "",
    });

    expect(html).toContain("data-legal-draft");
    expect(html).toContain('data-slot="alert"');
    expect(html).toContain('data-variant="warning"');
    expect(html).toContain("Contenido en borrador");
    expect(html).toContain("DRAFT");
  });

  it("renders data-rights as informational ARCO contact with no fake form", () => {
    const html = renderLegalHtml({
      docKey: "data-rights",
      status: "approved",
      settings: seed.settings,
      es: dataRights?.es ?? "",
      en: dataRights?.en ?? "",
    });

    expect(html).toContain("data-legal-arco-info");
    expect(html).toContain("Cómo ejercer tus derechos ARCO");
    expect(html).toContain("mailto:dev@wasistant.com");
    expect(html).toContain("Ruiz Cortinez #120");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain("<select");
    expect(html).not.toContain("<button");
  });
});

describe("loadPublicLegalDocument", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps remote draft status and bilingual bodies from /api/public/legal", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        status: "draft",
        content: {
          settings: { arcoEmail: "remote@example.test" },
          documents: {
            "privacy-policy": { es: "Borrador ES", en: "Draft EN" },
          },
        },
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await loadPublicLegalDocument("privacy-policy");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/public\/legal$/),
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(result.status).toBe("draft");
    expect(result.es).toBe("Borrador ES");
    expect(result.en).toBe("Draft EN");
    expect(result.settings.arcoEmail).toBe("remote@example.test");
  });

  it("falls back to the approved snapshot when the public legal API is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );

    const result = await loadPublicLegalDocument("privacy-policy");

    expect(result.status).toBe("approved");
    expect(result.es).toContain("AVISO DE PRIVACIDAD");
    expect(result.en?.trim()).toBeTruthy();
    expect(result.settings.arcoEmail).toBeTruthy();
  });

  it("falls back to seed bodies when remote content has an empty document", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          status: "approved",
          content: {
            settings: {},
            documents: { terms: { es: "", en: "" } },
          },
        }),
      })),
    );

    const result = await loadPublicLegalDocument("terms");

    expect(result.status).toBe("approved");
    expect(result.es?.trim()).toBeTruthy();
    expect(result.en?.trim()).toBeTruthy();
  });

  it("preserves page metadata for all public legal routes", () => {
    expect(legalPageMetadata("privacy-policy").title).toContain(
      "Aviso de privacidad",
    );
    expect(legalPageMetadata("terms").title).toContain("Términos del servicio");
    expect(legalPageMetadata("data-rights").title).toContain(
      "Tus derechos (ARCO)",
    );
  });
});
