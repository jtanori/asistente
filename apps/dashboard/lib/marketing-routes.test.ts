import { describe, expect, it } from "vitest";
import {
  MARKETING_INDUSTRY_SLUGS,
  contactPath,
  industryAlternates,
  industryPath,
  isPublicMarketingPath,
  marketingLanguageSwitch,
  normalizePathname,
} from "./marketing-routes";
import { buildIndustryMetadata, getMarketingSiteUrl } from "./marketing-seo";

describe("marketing routes and locale URLs", () => {
  it("builds Spanish-primary and English language-specific paths", () => {
    expect(MARKETING_INDUSTRY_SLUGS).toContain("services");
    expect(industryPath("services", "es")).toBe("/services");
    expect(industryPath("services", "en")).toBe("/en/services");
    expect(industryPath("vacation-rentals", "en")).toBe("/en/vacation-rentals");
    expect(contactPath("es")).toBe("/contact");
    expect(contactPath("en")).toBe("/en/contact");
  });

  it("returns canonical/hreflang alternates with Spanish x-default", () => {
    expect(industryAlternates("services")).toEqual({
      es: "/services",
      en: "/en/services",
      xDefault: "/services",
    });
  });

  it("switches language between equivalent URLs", () => {
    expect(marketingLanguageSwitch("services", "es")).toEqual({
      href: "/en/services",
      label: "English",
      lang: "en",
    });
    expect(marketingLanguageSwitch("services", "en")).toEqual({
      href: "/services",
      label: "Español",
      lang: "es",
    });
  });

  it("allow-lists only known public marketing pages and normalizes trailing slashes", () => {
    expect(normalizePathname("/services/")).toBe("/services");
    expect(isPublicMarketingPath("/services")).toBe(true);
    expect(isPublicMarketingPath("/services/")).toBe(true);
    expect(isPublicMarketingPath("/en/services")).toBe(true);
    expect(isPublicMarketingPath("/contact")).toBe(true);
    expect(isPublicMarketingPath("/en/contact")).toBe(true);
    for (const slug of MARKETING_INDUSTRY_SLUGS) {
      expect(isPublicMarketingPath(industryPath(slug, "es")), slug).toBe(true);
      expect(isPublicMarketingPath(industryPath(slug, "en")), slug).toBe(true);
    }
    for (const path of [
      "/en",
      "/es/services",
      "/en/unknown",
      "/services-extra",
      "/en/services/extra",
    ]) {
      expect(isPublicMarketingPath(path), path).toBe(false);
    }
  });

  it("builds locale-aware metadata with canonical and hreflang alternates", () => {
    const metadata = buildIndustryMetadata({
      slug: "services",
      locale: "en",
      title: "Wasistant for agencies",
      description: "Service business inquiries.",
    });
    expect(metadata.metadataBase?.toString()).toBe(`${getMarketingSiteUrl()}/`);
    expect(metadata.title).toBe("Wasistant for agencies");
    expect(metadata.alternates).toEqual({
      canonical: "/en/services",
      languages: {
        "es-MX": "/services",
        en: "/en/services",
        "x-default": "/services",
      },
    });
    expect(metadata.openGraph).toMatchObject({
      url: "/en/services",
      locale: "en_US",
      siteName: "Wasistant",
      type: "website",
    });
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });
});
