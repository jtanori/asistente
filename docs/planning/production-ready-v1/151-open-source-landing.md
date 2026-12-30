# Issue #151 — Public open-source products landing page

## Scope
- Canonical route: `/open-source` (chosen over `/codigo-abierto`; no alternate redirect added because it was optional and not separately approved).
- Public unauthenticated page under `apps/dashboard/app/(acme)/(public)/open-source/` using the canonical ACME `@ab/ui/theme.css` route layout and unedited ACME public-pages block (`PublicPageLayout`).
- Lists three verified projects with accurate descriptions from each repository README:
  - ACME-UI — https://github.com/jtanori/acme-ui
  - SecretWeaver — https://github.com/jtanori/SecretSurfer (display name SecretWeaver, repo URL verified canonical)
  - Rust-Admin — https://github.com/jtanori/rust-admin
- Each project card has name, short description and an accessible external link (`target="_blank"`, `rel="noopener noreferrer"`, visible focus, project-specific accessible name).
- Header nav links to existing public legal pages (`/privacy-policy`, `/terms`, `/data-rights`) via the shared public page chrome; no operator shell/session/tenant data or operator navigation.
- Bilingual ES/EN copy through existing i18n dictionaries (`openSource.*` keys) with parity; default Spanish, respects stored locale like other public pages.
- Middleware: add `/open-source` to `PUBLIC_PATHS` so unauthenticated access and trailing-slash normalization work; authenticated `/login?next=/open-source` remains safe. No API/backend/legal/session changes.

## Acceptance mapping
- Canonical route decision recorded here and in README/PR; route public without login; trailing slash access works.
- Three projects listed with verified URLs and README-accurate descriptions/links.
- No operator chrome/session data; accessible h1/h2 headings, links, responsive mobile/desktop; no overflow at 375px.
- Existing public legal routes untouched and still accessible; middleware tests cover `/open-source`, `/open-source/`.
- ES/EN dictionary parity (`pnpm i18n:check`), E2E covers public access/links/legal nav/no operator chrome/mobile/bilingual.
- No API/backend/legal-flow changes; no secrets/PII.

## Tests
- `apps/dashboard/lib/middleware.test.ts`: add `/open-source` and `/open-source/` public path checks and locked-onboarding allowlist check.
- `apps/dashboard/e2e/open-source.spec.ts`: public access/heading/cards/link href+target+rel/legal nav/no operator chrome; trailing slash; English locale copy; mobile no overflow.
- `apps/dashboard/lib/css-isolation.test.ts`: include open-source route in ACME public route isolation list.
- Update dashboard README screens/styling note for `/open-source`.

## Out of scope
- Alternate route/redirect, dynamic GitHub API fetching/stars, extra projects, operator nav links, visual design polish, legal content changes, API changes, ACME/other repo changes.
