# Plan — #341 Warm Coral Wave 1: frozen shell and layout foundations

## Context / dependencies

- Replaces superseded #311 cleanup scope with design-derived acceptance. Source: `DESIGN.md` shell/three-surface/density/component rules + frozen `PROMPTS.md` prompts 1–2 and screen layout prompts.
- Completed: #312 freeze, #315 focus ring, #316 tokens. Parallel Wave 1 counterpart: #330 shared primitives/status families (file ownership: #341 owns shell/layout; #330 owns primitives/status).

## Scope

- Shell visuals/layout: `components/shell/{wasistant-shell,shell-health-indicator,shell-account-menu}.tsx`, `components/ui/sidebar.tsx` where shell-level: Warm Sand active indicator/grouping/dividers, topbar title/health/account hierarchy, focus/hover/disabled states, no fake controls.
- Page-layout foundations: `components/acme/page.tsx`, `master-detail-block.tsx`, `three-column-block.tsx` and wrappers adapted from ACME primitives/blocks; full-height/independent-scroll/heading/accessibility conventions used by Wave 2.
- Define sidebar-only section navigation/active-heading/full-height pattern; screen-specific tab removal stays in #332/#333/#335/#336/#338.
- ACME-first/local ownership: start from ACME primitives/blocks, adapt/compose/extend locally as needed, keep semantic tokens/no raw colors/arbitrary radii, record upstream candidates/divergences in `docs/design/wasistant-acme-adoption-plan.md`.

## Non-goals

- No screen-specific content redesigns (#331–#338), no API/schema/business-logic changes, no mobile redesign (#313 deferred), no catalog product phases (#303–#306).

## Verification

- Token parity/no raw colors; shell/layout E2E/unit assertions for active nav/header/full-height/heading/focus/reduced-motion; dashboard typecheck/unit/ESLint/secrets; CI full `pnpm verify`.
- Visual QA against DESIGN.md + prompts 1–2; verify screen issues can consume shared primitives without duplicating them.

## Acceptance mapping

- [ ] Shell/layout foundations match DESIGN.md/prompts 1–2 using semantic tokens.
- [ ] Shared layout primitives/wrappers usable by Wave 2 without page-local colors/radii.
- [ ] Full-height/master-detail/active-heading/accessibility/focus tests pass.
- [ ] ACME adoption inventory/upstream candidates updated; CI green.
