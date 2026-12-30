# Adversarial review — #151

- Scope: only public landing route, middleware allowlist, i18n keys, README, tests; no API/session/tenant/legal-flow changes.
- Security/truthfulness: external links verified from GitHub repos; `SecretWeaver` display name vs `jtanori/SecretSurfer` URL verified from README/repo metadata; descriptions copied/condensed from READMEs, no invented features or dynamic claims.
- Access: `/open-source` added to PUBLIC_PATHS; trailing slash normalized; no operator chrome; no session/tenant data.
- Accessibility/responsive: semantic h1/h2, nav landmark from PublicPageLayout, external links have target/rel + project-specific aria-label, focus-visible ring via ACME buttonVariants, responsive card grid and no horizontal overflow.
- i18n: ES/EN keys added in both dictionaries; `pnpm i18n:check` gate; English locale verified.
- Tests: middleware unit + Playwright public route/links/mobile/bilingual + CSS isolation route list.
- Disposition: no findings; follow-up design polish remains out of scope per issue.
