export const MARKETING_LOCALES = ["es", "en"] as const;
export type MarketingLocale = (typeof MARKETING_LOCALES)[number];
export const DEFAULT_MARKETING_LOCALE: MarketingLocale = "es";

export const MARKETING_INDUSTRY_SLUGS = [
  "services",
  "restaurants",
  "vacation-rentals",
  "tours-experiences",
  "hotels",
] as const;
export type MarketingIndustrySlug = (typeof MARKETING_INDUSTRY_SLUGS)[number];

export function isMarketingLocale(value: unknown): value is MarketingLocale {
  return value === "es" || value === "en";
}

export function normalizeMarketingLocale(value: unknown): MarketingLocale {
  return value === "en" ? "en" : DEFAULT_MARKETING_LOCALE;
}

export function industryPath(
  slug: MarketingIndustrySlug,
  locale: MarketingLocale = DEFAULT_MARKETING_LOCALE,
): string {
  return locale === "en" ? `/en/${slug}` : `/${slug}`;
}

export function industryAlternates(slug: MarketingIndustrySlug): {
  es: string;
  en: string;
  xDefault: string;
} {
  return {
    es: industryPath(slug, "es"),
    en: industryPath(slug, "en"),
    xDefault: industryPath(slug, "es"),
  };
}

export function normalizePathname(pathname: string): string {
  if (pathname.length <= 1) return pathname;
  // Keep a single leading slash and remove trailing slashes for canonical matching.
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function contactPath(locale: MarketingLocale = DEFAULT_MARKETING_LOCALE): string {
  return locale === "en" ? "/en/contact" : "/contact";
}

/**
 * Public marketing routes must be explicitly allow-listed: planned industry
 * landing pages (Spanish primary and `/en/...` English equivalents) and the
 * inquiry page. Unknown paths remain auth-gated by middleware.
 */
export function isPublicMarketingPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  if (normalized === contactPath("es") || normalized === contactPath("en")) {
    return true;
  }
  return MARKETING_INDUSTRY_SLUGS.some(
    (slug) =>
      normalized === industryPath(slug, "es") ||
      normalized === industryPath(slug, "en"),
  );
}

export function marketingLanguageSwitch(
  slug: MarketingIndustrySlug,
  locale: MarketingLocale,
): {
  href: string;
  label: string;
  lang: string;
} {
  if (locale === "es") {
    return { href: industryPath(slug, "en"), label: "English", lang: "en" };
  }
  return { href: industryPath(slug, "es"), label: "Español", lang: "es" };
}
