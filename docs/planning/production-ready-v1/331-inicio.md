# Plan — #331 Warm Coral Wave 2: Inicio screen integration

## Context / source of truth / dependencies

- Frozen source: `docs/design/stitch-warm-coral-final/DESIGN.md`, `PROMPTS.md` **Prompt 3 (01 Inicio)** and **Prompt 41 (01 Inicio · Estados)**, screenshots `screenshots/01-inicio.png`, `screenshots/secondary/41-01-inicio-estados.png`.
- Wave 1 complete: #341 shell/layout foundations (`076ed60`) and #330 shared primitives/status families (`ed0f6df`), tokens #316/#315.
- Existing home implementation: `components/home/home-screen.tsx`, `home-health-card.tsx`, `assistant/onboarding-banner.tsx` (composed on Inicio), `lib/home-next-steps.ts`, `e2e/home.spec.ts`. Partial draft PR #344 (status badge + spacing/order tweak) is not a completed acceptance and should either be rebased into this full implementation or superseded; final PR must cover full scope below.
- ACME-first/local ownership: consume existing ACME/Wasistant primitives; adapt/compose locally only as needed; no duplicate primitives; semantic tokens only; record reusable/upstream candidates in `docs/design/wasistant-acme-adoption-plan.md`.

## Scope

1. **Page header / actions**
   - Preserve `PageLayout`/heading contract from #341; greeting `Hola, {name} · Estado actual...` using existing i18n/`user`, freshness line (`Actualizado ... · Último evento ...`) from real `summary.lastEventAt`/refresh time only when truthful (do not hardcode fake freshness).
   - Actions: secondary `Actualizar resumen` (existing refresh behavior) and primary `✦ Probar asistente` (existing `PreviewSheet`); one primary action; no fake controls.
2. **Prioritized attention queue (dominant panel)**
   - Build from `deriveHomeNextSteps(summary)`/existing real summary state, preserving real destinations; render action rows as grouped panel (not nested cards), one accent per row: severe allergy Danger stripe + compact Danger soft badge + Warning handoff badge only when real conversation data supports it; reservation received-not-confirmed Warning callout; knowledge gaps/drafts neutral/attention action; all with real links/buttons (Abrir Bandeja / Revisar solicitud / Abrir Conocimiento).
   - Empty/ready state: positive `Todo al día` panel with catalog/knowledge/assistant links (existing `home.nextSteps.empty*` copy reused or extended ES/EN).
   - If summary lacks structured allergy/urgent rows, do not invent backend data: render available queue from real summary; support allergy presentation when data exists; record any data-contract gap in PR/issue without adding API/schema changes.
3. **Operational summary — flat grouped layout**
   - Keep real metrics/links (open conversations + assistant/handoff counts, new leads, handoffs, pending reservations, knowledge gaps/drafts, failures/fallos) but restructure into flat grouped rows with spacing/single dividers (Actividad operativa / Acciones pendientes / Contexto del sistema), no nested bordered cards; stronger metric typography/tabular numerals.
   - Preserve every existing link destination and `summary` API contract; loading/empty/error/retry/partial error behavior.
4. **Balanced 12-column layout**
   - Action queue full-width dominant; below, operational summary (dominant column) and compact `Estado del asistente` health panel (secondary) aligned as a balanced grid without L-shaped void.
   - Health panel: use shared `OperationalStatusBadge`/semantic tokens, show state, WhatsApp channel status, last correct response/last success, recent errors/last failure, published version if real config exists, link `Ver estado del servicio`; keep existing health alert for non-operational states and `OnboardingBanner` behavior.
5. **States (Prompt 41)**
   - Loading skeletons for queue/summary/health; empty/new-business guidance without fabricated metrics; error + Reintentar; `Todo al día`; health attention/disconnected alerts keeping metrics visible. Keep real retry/link actions and accessible status roles.
6. **Tests / verification**
   - Preserve/extend `e2e/home.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts`, `health.spec.ts`; add assertions for grouped labels/links/status badges/empty/error/loading/onboarding/health states without brittle pixel tests; unit tests for `lib/home-next-steps` if expanded.
   - Dashboard typecheck/unit, changed-file ESLint, token parity, `pnpm secrets`, CI full `pnpm verify` (build/routes/E2E). Desktop visual QA vs prompts 3/41; verify no overflow/fake controls.

## Non-goals / deferred

- No API/schema/business-logic changes or new metrics; no backend allergy model addition in this issue; no Bandeja/Clientes/etc integration; no mobile redesign (#313 deferred); no marketing/auth/onboarding route redesign; no raw colors/arbitrary radii.

## Risks / edge cases

- Real summary can be zero/null/partial/error; no fabricated `3 acciones` or fake updated timestamps; queue counts must derive from real data.
- Existing E2E selectors (`home-next-steps`, `home-health-card`, headings/link names, retry/loading text) must remain stable or be updated within this issue; keep ES/EN i18n parity (`pnpm i18n:check`).
- Health/ownership/allergy status semantics must remain distinct; never use coral as status; Danger/Warning pairing only with real data.
- Layout must not regress mobile overflow/current mobile behavior; use responsive stacking while mobile redesign stays #313.

## Acceptance mapping

- [ ] Inicio main + prompt-41 states match frozen DESIGN.md/prompts 3/41 using #330/#341 primitives/tokens; real data/links/actions preserved; all existing related tests updated/passing; CI green; no API/schema/raw-color changes.
