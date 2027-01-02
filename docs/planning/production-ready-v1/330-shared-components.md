# Plan — #330 Warm Coral Wave 1: shared shell, primitives and status families

## Context / dependencies

- Runs after **#311** (layout/navigation contract) and completed #315/#316/#310; blocks Wave 2 (#331–#338). Frozen source: `DESIGN.md` + prompt 1 foundations / prompt 2 shared shell patterns.
- Owns reusable visual/status primitives only; no page-specific redesigns.

## Scope

- Shell visual alignment: `components/shell/wasistant-shell.tsx`, `shell-health-indicator.tsx`, `shell-account-menu.tsx`, `components/ui/sidebar.tsx`; Warm Sand rail/active indicator/grouping/dividers, topbar title/health/account hierarchy, hover/focus/disabled states, no fake controls.
- Shared primitives: audit/align `components/ui/{button,badge,alert,inline-notice,card,input,textarea,select,input-group,checkbox,form-field,empty,error-state,loading-state,data-state,alert-dialog,sheet,popover,dropdown-menu}.tsx` via semantic tokens only; keep ACME contracts/behaviors; no raw colors/arbitrary radii.
- Shared status families (create/compose reusable components as needed, e.g. `components/shared/status-*` or `components/ui/status-*`): OperationalStatusBadge, AttentionBanner/attention callout, severe allergy Danger signal pairing (compact Danger badge + 3 px stripe, paired Warning handoff), ownership indicator (Info-blue Asistente, Warning handoff, Human indigo), ConfigurationStatusBadge/version lifecycle, SystemHealthIndicator separation, contextual help links.
- Document shared component/token usage and update parity/component tests; components must consume `--color-*` translations per `packages/ui/README.md`.

## Non-goals

- No screen-specific layout/copy/data/API/schema/business-logic changes; no mobile pass; no catalog product phases; no marketing redesign.

## Verification

- Component/unit tests, E2E shell/status/focus/accessibility assertions, token parity (`pnpm --filter @ab/ui check:parity`), dashboard typecheck/unit/ESLint/secrets/CI full verify.
- Visual QA against prompts 1/2; verify no raw colors/arbitrary radii, status semantics distinct, no fake controls.

## Acceptance mapping

- [ ] Shell and reusable primitives/status families match frozen tokens/DESIGN.md and are reusable by Wave 2 screens.
- [ ] Accessibility/status semantics tests pass; existing shell/component behavior preserved; CI green.
- [ ] No page-specific redesigns/API/schema/raw colors.
