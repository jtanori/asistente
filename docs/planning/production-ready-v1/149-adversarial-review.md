# Adversarial review — #149 dashboard performance baseline

- Scope: baseline/perf docs + server-rendered public legal markdown slot optimization; no API/session/tenant/schema/cache/Server Action changes.
- Security/PII: legal content is public; no tenant/session data moved or cached; `/api/public/legal` `cache: "no-store"` and 1.5s timeout unchanged; no secrets in docs/PR evidence.
- SSR/SEO/behavior: public legal pages remain server-fetched dynamic routes; markdown is rendered on the server before serialization so HTML still contains headings/links/sections; DRAFT banner, ARCO contact, legal tokens, ES/EN `lang` sections, navigation and metadata unchanged.
- Hydration/RSC: server page `LegalDocumentPage` passes pre-rendered `ReactNode` slots as props to client `LegalDocumentView`; no client-only APIs used in `LegalBody`/`react-markdown` `Markdown`; tested via `renderToStaticMarkup` and CI E2E.
- Accessibility/links: existing ACME components and `Link` rendering preserved; no new interactive elements.
- Version/caching claims: Next 15 decision documented; no Next 16 flags added; field Web Vitals marked not measured rather than claimed.
- Tests: unit tests cover legal rendering behavior + guard that `legal-document-view.tsx` no longer imports markdown renderer; full CI E2E covers legal pages.
- Disposition: no findings; follow-up phases listed in plan/issue.
