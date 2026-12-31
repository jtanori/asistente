import { describe, expect, it } from "vitest";
import {
  contactAlternates,
  getContactPageContent,
} from "./marketing-contact-content";
import { buildContactMetadata } from "./marketing-seo";

describe("marketing contact content", () => {
  it("keeps ES/EN contact content parity and truthful consent/privacy copy", () => {
    const es = getContactPageContent("es");
    const en = getContactPageContent("en");
    expect(es.locale).toBe("es");
    expect(en.locale).toBe("en");
    expect(es.industries.map((item) => item.value)).toEqual(
      en.industries.map((item) => item.value),
    );
    expect(es.industries.length).toBe(6);
    expect(Object.keys(es.errors).sort()).toEqual(Object.keys(en.errors).sort());
    for (const content of [es, en]) {
      expect(content.consent.privacyHref).toBe("/privacy-policy");
      expect(content.errors.rateLimited.length).toBeGreaterThan(10);
      expect(content.success.description.length).toBeGreaterThan(20);
      expect(content.fields.message.hint.length).toBeGreaterThan(10);
    }
  });

  it("builds canonical and hreflang contact metadata", () => {
    const es = getContactPageContent("es");
    const metadata = buildContactMetadata({
      locale: "es",
      title: es.meta.title,
      description: es.meta.description,
    });
    expect(metadata.alternates).toEqual({
      canonical: "/contact",
      languages: {
        "es-MX": "/contact",
        en: "/en/contact",
        "x-default": "/contact",
      },
    });
    expect(contactAlternates()).toEqual({
      es: "/contact",
      en: "/en/contact",
      xDefault: "/contact",
    });
    const en = getContactPageContent("en");
    const enMetadata = buildContactMetadata({
      locale: "en",
      title: en.meta.title,
      description: en.meta.description,
    });
    expect(enMetadata.alternates).toMatchObject({ canonical: "/en/contact" });
    expect(enMetadata.openGraph).toMatchObject({ locale: "en_US", url: "/en/contact" });
  });
});
