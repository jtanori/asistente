import {
  contactPath,
  industryPath,
  marketingLanguageSwitch,
  type MarketingIndustrySlug,
  type MarketingLocale,
} from "@/lib/marketing-routes";
import type { MarketingChrome } from "./content-types";

export function getMarketingChrome(
  slug: MarketingIndustrySlug,
  locale: MarketingLocale,
): MarketingChrome {
  const languageSwitch = marketingLanguageSwitch(slug, locale);
  if (locale === "en") {
    return {
      navLabel: "Main navigation",
      nav: [
        { label: "Benefits", href: "#beneficios" },
        { label: "Capabilities", href: "#producto" },
        { label: "How it works", href: "#como-funciona" },
        { label: "FAQ", href: "#preguntas" },
      ],
      loginLabel: "Sign in",
      ctaLabel: "Meet Wasistant",
      languageSwitch,
      footerNavLabel: "Footer",
      footerNav: [
        { label: "Benefits", href: "#beneficios" },
        { label: "Capabilities", href: "#producto" },
        { label: "How it works", href: "#como-funciona" },
        { label: "FAQ", href: "#preguntas" },
      ],
      legalNav: [
        { label: "Privacy", href: "/privacy-policy" },
        { label: "Terms", href: "/terms" },
        { label: "Your rights", href: "/data-rights" },
        { label: "Open source", href: "/open-source" },
      ],
      contactLabel: "Contact",
      footerTagline:
        "Bilingual WhatsApp receptionist for businesses in Mexico. Responses use only approved business information and requests are confirmed by your team.",
    };
  }
  return {
    navLabel: "Navegación principal",
    nav: [
      { label: "Beneficios", href: "#beneficios" },
      { label: "Capacidades", href: "#producto" },
      { label: "Cómo funciona", href: "#como-funciona" },
      { label: "Preguntas frecuentes", href: "#preguntas" },
    ],
    loginLabel: "Iniciar sesión",
    ctaLabel: "Conoce a Wasistant",
    languageSwitch,
    footerNavLabel: "Pie de página",
    footerNav: [
      { label: "Beneficios", href: "#beneficios" },
      { label: "Capacidades", href: "#producto" },
      { label: "Cómo funciona", href: "#como-funciona" },
      { label: "Preguntas frecuentes", href: "#preguntas" },
    ],
    legalNav: [
      { label: "Privacidad", href: "/privacy-policy" },
      { label: "Términos", href: "/terms" },
      { label: "Tus derechos", href: "/data-rights" },
      { label: "Código abierto", href: "/open-source" },
    ],
    contactLabel: "Contacto",
    footerTagline:
      "Recepcionista bilingüe de WhatsApp para negocios en México. Responde solo con información aprobada de tu negocio y tu equipo confirma cada solicitud.",
  };
}

export function getContactChrome(locale: MarketingLocale): MarketingChrome {
  const services = industryPath("services", locale);
  const otherContact = contactPath(locale === "es" ? "en" : "es");
  const languageSwitch =
    locale === "es"
      ? { href: otherContact, label: "English", lang: "en" }
      : { href: otherContact, label: "Español", lang: "es" };

  if (locale === "en") {
    return {
      navLabel: "Main navigation",
      nav: [
        { label: "Home", href: "/" },
        { label: "Services", href: services },
        { label: "FAQ", href: `${services}#preguntas` },
      ],
      loginLabel: "Sign in",
      ctaLabel: "Request information",
      languageSwitch,
      footerNavLabel: "Footer",
      footerNav: [
        { label: "Services", href: services },
        { label: "FAQ", href: `${services}#preguntas` },
      ],
      legalNav: [
        { label: "Privacy", href: "/privacy-policy" },
        { label: "Terms", href: "/terms" },
        { label: "Your rights", href: "/data-rights" },
        { label: "Open source", href: "/open-source" },
      ],
      contactLabel: "Contact",
      footerTagline:
        "Bilingual WhatsApp receptionist for businesses in Mexico. Responses use only approved business information and requests are confirmed by your team.",
    };
  }

  return {
    navLabel: "Navegación principal",
    nav: [
      { label: "Inicio", href: "/" },
      { label: "Servicios", href: services },
      { label: "Preguntas frecuentes", href: `${services}#preguntas` },
    ],
    loginLabel: "Iniciar sesión",
    ctaLabel: "Solicitar información",
    languageSwitch,
    footerNavLabel: "Pie de página",
    footerNav: [
      { label: "Servicios", href: services },
      { label: "Preguntas frecuentes", href: `${services}#preguntas` },
    ],
    legalNav: [
      { label: "Privacidad", href: "/privacy-policy" },
      { label: "Términos", href: "/terms" },
      { label: "Tus derechos", href: "/data-rights" },
      { label: "Código abierto", href: "/open-source" },
    ],
    contactLabel: "Contacto",
    footerTagline:
      "Recepcionista bilingüe de WhatsApp para negocios en México. Responde solo con información aprobada de tu negocio y tu equipo confirma cada solicitud.",
  };
}

export function industryBrandHref(locale: MarketingLocale): string {
  return locale === "en" ? "/" : "/";
}

export function industryCanonicalHref(
  slug: MarketingIndustrySlug,
  locale: MarketingLocale,
): string {
  return industryPath(slug, locale);
}
