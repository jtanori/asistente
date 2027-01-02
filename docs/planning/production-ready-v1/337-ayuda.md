# Plan — #337 Warm Coral Wave 2: Ayuda screen integration

## Context / dependencies

- Frozen source: prompts **10 (Ayuda Centro)**, **11 (Ayuda Artículo)**, **42 (Ayuda · Resultados de búsqueda)**, **43 (Ayuda · Búsqueda sin resultados)**, **44–61 (remaining 18 published guide article layouts)**; screenshots in `screenshots/` and `screenshots/secondary/42-*`–`61-*`.
- Requires Wave 1 #330 shared components/tokens (and #311 layout conventions); #316 tokens; mobile #313 deferred.

## Scope

- Update `components/help/{help-screen,help-tip}.tsx` plus `lib/help-sections.ts` and/or extracted help article/category components as needed; preserve existing real guide content/anchors/youtube? no; no fake search/controls.
- Help Center home: prominent search input/filtering, grouped categories (Primeros pasos; Conocimiento y respuestas; Comportamiento del asistente; Operación y atención humana; WhatsApp e integraciones; Cuenta y administración; Validación y resolución de problemas), recommended guides, contextual deep links, legal links.
- Search results and no-results states using real guide content/filter; accessible result counts/clear/search behavior; deep-link anchors.
- Article layout: breadcrumbs, category nav, title/meta (updated/reading time where real), introduction, numbered steps, callouts, next step, related articles, primary product action, legal disclaimer; reuse layout for all 18 remaining published guides; ensure sections/anchors match existing guide content (no invented guides/dead links).
- Preserve existing help anchors/section links/contextual `HelpTip` deep links and i18n ES/EN.

## Non-goals

- No new support product/content beyond existing published guides; no fake search engine/chat/support form; no API/schema changes; no mobile redesign; no marketing pages.

## Tests / verification

- Update/extend `e2e/help.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts` as needed; preserve help reachability/contextual tips/anchors/section link tests and add search results/no-results/article layout/all-guide coverage assertions.
- Unit tests `help-sections.test.ts` remain/expand for categories/articles/search; token parity; dashboard typecheck/unit/ESLint/secrets/CI verify.
- Visual QA prompts 10/11/42–61 desktop; verify all 18 guide layouts present, no dead links/fake controls, no raw colors/arbitrary radii.

## Risks / edge cases

- Existing guide content may be organized differently from 18 prompt articles; map frozen article templates to real current guides/sections rather than inventing content; document mapping. Before implementation, audit which of the 18 guides have real published content; do not fabricate missing guides—record any content gap and defer missing article layouts to a content/follow-up instead of blocking existing guides.
- Search must handle accents/case/empty results gracefully; no fake search if backend absent (client-side real filter over existing content).
- Preserve anchors/contextual help links from app screens; tests help.spec.

## Acceptance mapping

- [ ] Help Center/search/no-results/article and all 18 guide layouts match frozen prompts 10/11/42–61 and DESIGN.md using shared Wave 1 components.
- [ ] Existing help anchors/contextual links/i18n behavior preserved; tests updated; CI green.
- [ ] No fake search/controls/API/schema/raw colors/arbitrary radii.
