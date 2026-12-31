import type { Metadata } from "next";
import {
  industryAlternates,
  industryPath,
  type MarketingIndustrySlug,
  type MarketingLocale,
} from "./marketing-routes";

export const DEFAULT_MARKETING_SITE_URL = "https://app.wasistant.com";

export function getMarketingSiteUrl(): string {
  const raw = process.env.DASHBOARD_URL?.trim();
  if (!raw) return DEFAULT_MARKETING_SITE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_MARKETING_SITE_URL;
  }
}

export function buildIndustryMetadata({
  slug,
  locale,
  title,
  description,
}: {
  slug: MarketingIndustrySlug;
  locale: MarketingLocale;
  title: string;
  description: string;
}): Metadata {
  const canonical = industryPath(slug, locale);
  const alternates = industryAlternates(slug);
  return {
    metadataBase: new URL(getMarketingSiteUrl()),
    title,
    description,
    alternates: {
      canonical,
      languages: {
        "es-MX": alternates.es,
        en: alternates.en,
        "x-default": alternates.xDefault,
      },
    },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "Wasistant",
      locale: locale === "es" ? "es_MX" : "en_US",
      type: "website",
    },
  };
}
