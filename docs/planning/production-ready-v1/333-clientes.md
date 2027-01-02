# Plan — #333 Warm Coral Wave 2: Clientes visual integration

## Context / source of truth / dependencies

- Frozen source: `DESIGN.md`, **Prompt 5 (03 Clientes)**, **Prompt 36 (03 Clientes · Tablero)**, **Prompt 37 (03 Clientes · Estados y variantes)**; screenshots `03-clientes.png`, `secondary/36-*`, `secondary/37-*`.
- Depends on Wave 1 #341 layout/shell + #330 shared components/status (e.g. `OperationalStatusBadge`, `AttentionBanner`, `OwnershipIndicator` where relevant) + #316 tokens.
- Existing implementation: `components/leads/leads-screen.tsx`, `lib/lead-filters.ts`, `lib/lead-optimistic.ts`, `lib/lead-field-guidance.ts`, `components/master-detail-block.tsx` (use #341 primitive where appropriate), tests mostly in `e2e/inbox.spec.ts` (leads), plus `i18n.spec.ts`, `ui-quality.spec.ts`, `shell.spec.ts`, `session-guard.spec.ts`.
- ACME-first/local ownership: compose existing ACME/Wasistant primitives and tokens; no new duplicate primitive implementation; parity/no raw colors.

## Scope

1. **Full-height master-detail contract (carried from superseded #311)**
   - Remove `PageLayout` wrapper/header/description/padding/max-width from Clientes; screen fills shell main below header, no page scroll; list/board and detail panels scroll independently (`min-h-0`, per-column overflow); accessible heading/title coordinated with #341 shell/topbar or integrated without duplicate h1; update existing heading/section assertions.
   - Integrate filters/search/actions into column/panel headers instead of exterior page header; preserve list/board toggle, detail panel, mobile list→detail and no horizontal overflow.
2. **Visual/state integration (Prompts 5/36/37)**
   - List panel: header `Clientes` + real count, view segmented control `Lista`/`Tablero`, distinct filter toolbar (search `Buscar clientes`, status, completeness), grouped rows/sections (complete/incomplete requests or existing list grouping), selected row treatment (Brand Soft Fill/left indicator as appropriate), lifecycle/status badges via shared `OperationalStatusBadge` semantics (`Nuevo`, `Contactado`, `Convertido`, `Perdido`), completeness badges, attention/follow-up states.
   - Board view: columns/cards for lifecycle statuses with real counts/leads, clear hierarchy, selected detail association, filters/search integrated; no nested-card clutter; empty/loading/error states for board.
   - Detail panel: lead identity/intent/status select, request actions (confirm/propose time/reject/change status as existing), reservation/lead fields, completeness/notes, status feedback and optimistic/rollback errors, empty-selection state; no fake actions or dead links; preserve links to conversation/inbox where existing.
   - States (Prompt 37): list/board empty, filtered empty, loading, error/retry, optimistic saving/success/rollback error, incomplete/complete variants, lifecycle variants, mobile list→detail/filter behavior.
3. **Preserve real behavior/contracts**
   - Preserve API/data payload shape, status updates, optimistic serialization/locking/rollback, filters/search/board/list URL or local state semantics, session guard, i18n ES/EN, focus/accessibility, mobile flows. No API/schema/business-logic changes.
4. **Tests / verification**
   - Update/extend leads assertions in `e2e/inbox.spec.ts` (status updates/rollback, filters/board/list/mobile/detail/session guard) and `i18n.spec.ts`/`ui-quality.spec.ts`/`shell.spec.ts`; add assertions for full-height/no-page-scroll/independent scroll, status/complete badges, empty/error/loading, board/list parity.
   - Unit tests `lead-filters`, `lead-optimistic`, `lead-field-guidance` remain/expand; dashboard typecheck/unit, ESLint changed files, token parity, `pnpm secrets`, CI full `pnpm verify`. Desktop visual QA prompts 5/36/37.

## Non-goals / deferred

- No API/schema/business-logic changes or new lead features; no mobile redesign (#313); no unrelated Bandeja/other screen edits; no raw colors/arbitrary radii.

## Risks / edge cases

- Removing PageLayout and changing grid structure can break existing tests/section locators/mobile layout; update carefully and keep no-overflow checks.
- Optimistic select/status updates must keep serialization, rollback and accessible error announcements intact while rows/cards restyle.
- List vs board selection/detail behavior must stay consistent; filters apply to both; empty/filtered states must not show stale detail.
- Lead payload fields/reservation data vary by vertical pack; preserve pack-aware labels/copy and no fake defaults.
- Shared `inbox.spec.ts` is touched by #332 too; sequential order #332 → #333 avoids conflicts.

## Acceptance mapping

- [ ] Clientes list/board/detail/states match DESIGN.md/prompts 5/36/37 with #341/#330 foundations; full-height/master-detail and mobile behavior preserved; optimistic/filter/status/session/i18n tests pass/extended; CI green; no API/schema/raw-color changes.
