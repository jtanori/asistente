# Plan — #331 Warm Coral Wave 2: Inicio screen integration

## Context / dependencies

- Frozen source: `docs/design/stitch-warm-coral-final/DESIGN.md`, `PROMPTS.md` prompts **3 (01 Inicio)** and **41 (01 Inicio · Estados)**, screenshots `screenshots/01-inicio.png` and `screenshots/secondary/41-01-inicio-estados.png`.
- Requires Wave 1: **#311** (layout/navigation contract) and **#330** (shared shell/primitives/status families), plus merged **#316** tokens. No mobile redesign (#313 deferred).

## Scope

- Update `apps/dashboard/components/home/home-screen.tsx` and `home-health-card.tsx`, plus `components/assistant/onboarding-banner.tsx` only where composed on Inicio; use shared Wave 1 primitives/status components (no new page-local primitives).
- Integrate frozen command-center layout: page heading/description hierarchy, summary metric cards (open conversations, assistant-handled, new clients, handoffs, pending reservations, unanswered questions, drafts, failures), prioritized action queue with real links, flat grouped operational summary (no nested cards where DESIGN.md says flat rows), assistant/system health panel separating assistant/WhatsApp/services, onboarding resume card, contextual help links.
- Cover frozen states from prompt 41: loading/skeletons, empty/no activity, partial/error/retry, health degraded/attention/disconnected, onboarding incomplete/completed, long counts/zero states, focus/keyboard and reduced motion.
- Preserve existing API calls/contracts, links/deep links, `deriveHomeNextSteps`, health mapping, real data/truthfulness, i18n ES/EN, accessibility headings/landmarks.

## Non-goals

- No API/schema/business-logic changes or new product metrics; no fake data/controls; no Bandeja/Clientes/etc screen work; no mobile redesign; no marketing pages.

## Tests / verification

- Extend/update `apps/dashboard/e2e/home.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts` as needed for new markup/headings/states; preserve existing loading/error/empty/onboarding/health assertions.
- Unit tests for `deriveHomeNextSteps`/formatting unchanged or extended; token parity no raw colors; dashboard typecheck/unit, changed-file ESLint, `pnpm secrets`, CI full `pnpm verify`.
- Visual QA against screenshots/prompts 3/41 at desktop widths; verify no horizontal overflow/no fake controls.

## Risks / edge cases

- Nested-card rule vs existing `Card` compositions; use flat grouped rows where specified without losing semantics.
- Real data can be zero/null; ensure no fake health/connection signals and preserved retry behavior.
- Heading count/order for accessibility; avoid duplicate h1 when shell topbar heading exists per #311 contract.

## Acceptance mapping

- [ ] Inicio main + states match frozen prompts 3/41 and DESIGN.md using shared Wave 1 tokens/components.
- [ ] All existing real links/actions/health/onboarding/i18n behavior preserved; E2E/unit updated and CI green.
- [ ] No raw colors/arbitrary radii; no API/schema changes.
