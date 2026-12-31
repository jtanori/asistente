# Marketing industry landing system

Shared architecture for industry-specific public landing pages (first consumer:
agencies/services `.services` in #265). Main brand landing at `/` remains the
editorial composition from #255; industry pages compose shared marketing
sections under `apps/dashboard/components/marketing/` using `@ab/ui` theme
tokens and ACME primitives.

## Components

| Component | File | Responsibility |
| --- | --- | --- |
| `SiteHeader` | `site-header.tsx` | Localized public navigation, brand link, login and language-switch links, demo anchor CTA. |
| `IndustryHero` | `industry-hero.tsx` | Industry-specific headline/copy/CTAs, hero image, illustrative chat preview. |
| `IndustryBenefits` | `industry-benefits.tsx` | Three outcome-oriented benefits with mapped icons. |
| `ProductShowcase` | `product-showcase.tsx` | Capability bands with copy, bullets and illustrative UI panels. |
| `ConversationDemo` | `conversation-demo.tsx` | Shared presentational WhatsApp demonstration boundary; scenarios supplied by the consumer (#260). |
| Demo scenarios | `demo-scenarios.ts` | Typed scenario catalog (`agency` first, `restaurant` ready for #259) for ES/EN with visible illustrative disclaimer, pending status and localized WhatsApp prefill messages. |
| `HowItWorks` | `how-it-works.tsx` | Accompanied setup steps. |
| `TrustSection` | `trust-section.tsx` | Approved-information rules and escalation example. |
| `IndustryFAQ` | `industry-faq.tsx` | Accessible native disclosure FAQ. |
| `FinalCTA` | `final-cta.tsx` | Inquiry CTA and demo anchor CTA. |
| `SiteFooter` | `site-footer.tsx` | Localized public footer, legal links and language switch. |
| `IndustryLandingPage` | `industry-page.tsx` | Composes the sections from one `IndustryPageContent` config. |

`components/marketing/content-types.ts` defines the content/config contract.
Every industry page supplies its own hero, pain points, capabilities, demo
scenario, trust/FAQ and CTA copy for both locales; the layout primitives are
shared, not the content. This prevents cloned pages with swapped headlines.

`components/marketing/marketing-chrome.ts` supplies localized navigation,
language-switch and footer chrome for each locale.

## Locale-aware URLs and SEO

`lib/marketing-routes.ts` is the single route contract:

- Spanish is primary with no locale prefix: `/services`, `/restaurants`,
  `/vacation-rentals`, `/tours-experiences`, `/hotels`, `/contact`.
- English uses a language-specific `/en/...` URL: `/en/services`,
  `/en/restaurants`, etc.
- `industryAlternates(slug)` returns canonical/hreflang alternates:
  `es-MX` → Spanish path, `en` → English path, `x-default` → Spanish path.
- `marketingLanguageSwitch(slug, locale)` returns the equivalent URL in the
  other locale.
- `isPublicMarketingPath()` allow-lists only the planned marketing slugs (both
  locales) and contact routes; all other paths remain auth-gated by middleware.

`lib/marketing-seo.ts` builds route metadata with `metadataBase` from
`DASHBOARD_URL` (fallback `https://app.wasistant.com`), self-referential
canonical, `hreflang` alternates, robots, and truthful Open Graph basics.
Images/social cards are deferred to #270.

## Rendering, CSS and auth boundaries

- Spanish marketing routes live under `app/(marketing-es)/`; English routes
  under `app/(marketing-en)/en/...`. Each root layout renders `<html lang>` for
  its locale via `RootDocument` without the operator i18n provider, and imports
  only `app/acme.css` (never legacy `globals.css`).
- Pages are server-rendered from content configs; no operator session, tenant
  data, forms or API calls are included in the layout shell.
- Middleware serves public marketing paths unauthenticated and also allows them
  while onboarding is locked; `/landing` canonicalization, `/login` and all
  protected routes keep their existing behavior.
- CTA anchors are section anchors until #261 adds the real inquiry journey;
  `IndustryLandingPage` accepts `inquiryHref` and defaults to the locale's
  contact path.

## First industry consumer — `/services` (#265)

`components/marketing/industries/services-content.ts` supplies the ES/EN agency
content config. `app/(marketing-es)/services/page.tsx` and
`app/(marketing-en)/en/services/page.tsx` render it through
`IndustryLandingPage` with the agency demo scenario (#260), the real inquiry
CTA at `/contact` or `/en/contact` (#261), locale canonical/hreflang metadata,
and the marketing root layouts (`lang` + ACME-only CSS). `e2e/services.spec.ts`
covers the route, demo disclaimer/WhatsApp CTA, inquiry links, metadata,
public auth gate and mobile overflow.

## Tests

- `lib/marketing-routes.test.ts` covers locale paths, alternates, language
  switch, allow-list matching, normalization and metadata.
- `lib/middleware.test.ts` covers public marketing paths, trailing slashes,
  protected unknown paths and onboarding-locked behavior.
- `lib/css-isolation.test.ts` ensures marketing root layouts load only ACME
  CSS and set the correct `lang`.
- #265 adds route-level E2E coverage for `/services` and `/en/services`
  (accessibility, metadata/canonical/hreflang, mobile overflow and shared demo).
