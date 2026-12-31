# Plan — #278 migrate /leads and retire legacy globals.css

## Context
`/leads` lives in `(legacy)/(app)/leads/page.tsx` and loads legacy `globals.css`; #229/#230/#272 migrate settings/knowledge/inbox. `LeadsScreen` uses `PageLayout` plus some legacy classes (`clients-*`/`badge-*`/table wrappers) and optimistic lead status actions. Once all four routes move, legacy root layout/`globals.css` can be removed.

## Scope
1. Move `/leads` to `(acme)/(app)/leads/page.tsx`; delete legacy route/layout; ensure ACL shell/providers inherited.
2. Migrate `leads-screen.tsx` (and any inbox context shared classes if needed) from legacy classes to ACME/Tailwind tokens and ACME primitives (`PageLayout`, `Card`, `Badge` soft variants, `Table`/custom tokens, `Button`, `Select` Radix after #277, `EmptyState`/`ErrorState`, `Alert`/`InlineNotice`), preserving list/board views, lead details, proposal-time flow, optimistic updates, session/unsaved guards, polling and E2E selectors.
3. After #229/#230/#272/#278 are merged, remove `apps/dashboard/app/(legacy)/layout.tsx`, `apps/dashboard/app/(legacy)`, `apps/dashboard/app/globals.css`, and legacy CSS references/tests/README pointers; update CSS-isolation tests to assert only ACME/marketing root layouts remain with no legacy token leakage.
4. Update `scripts/check-dashboard-routes.sh`/route tests only for expected ACME shell behavior; no auth/API/schema changes.
5. Tests: existing inbox/leads/ui-quality E2E; CSS-isolation E2E for `/leads` ensuring `legacyAccent=""`/ACME canvas; full CI build.

## Acceptance mapping
- `/leads` under `(acme)` with no globals; legacy files/globals removed safely.
- All leads/inbox/knowledge/settings routes ACME-only; tests/E2E green.
