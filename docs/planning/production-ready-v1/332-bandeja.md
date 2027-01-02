# Plan — #332 Warm Coral Wave 2: Bandeja visual integration

## Context / source of truth / dependencies

- Frozen source: `DESIGN.md`, **Prompt 4 (02 Bandeja)**, **Prompt 34 (02 Bandeja · Estados de datos)**, **Prompt 35 (02 Bandeja · Conversación humana y envío)**; screenshots `02-bandeja.png`, secondary `34-*`, `35-*`.
- Depends on Wave 1 #341 shell/layout + #330 shared primitives/status components + #316 tokens. Existing inbox uses ACME `ThreeColumnBlock`/`MasterDetailBlock`; preserve mechanics while integrating frozen visuals/full-height behavior.
- Files: `components/inbox/{inbox-screen,conversation-list,conversation-thread,context-panel,inbox-state}.tsx`, `components/three-column-block.tsx`/`master-detail-block.tsx` only via shared #341 primitives, `lib/inbox.ts`, `lib/format.ts`/`lib/status.ts`, tests `e2e/inbox.spec.ts`, `conversation-thread.spec.ts`, `health.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts`.
- ACME-first/local ownership: use shared status components (`OwnershipIndicator`, `OperationalStatusBadge`, `AttentionBanner`, `SevereAllergyBadge`) and tokens; no raw colors/arbitrary radii; preserve existing state/API logic.

## Scope

1. **Full-height layout contract (carried from superseded #311)**
   - Remove `PageLayout` wrapper/header/padding/max-width from Bandeja; screen fills shell main below header, page does not scroll (documents/`overflow-auto` only within list/thread/context columns). Keep accessible page heading/title contract coordinated with #341 shell topbar (or visually integrated heading) and update heading assertions without duplicating h1.
   - Ensure list rail/thread/context columns `min-h-0` with independent vertical scroll; mobile list↔thread↔context sheet behavior/focus return preserved.
   - Default selection: when conversations load and `?c=` absent/invalid, select first visible conversation respecting `?owner=` filters via `replace`; preserve explicit deep links; document URL behavior and avoid loops with polling/filter changes.
   - Thread scrolls to last message on load/selection/refresh only as appropriate without moving page/sidebar.
2. **Visual surfaces / hierarchy (Prompt 4)**
   - List rail subtle inset/warm neutral + strong divider; workspace white; context rail inset with border; active row Brand Soft Fill + 3px Brand Solid indicator; differentiate search/filter/buttons (no monochrome surfaces).
   - Filter chips (`Todas`, `Asistente`, `Atención`, `Conmigo`) fit fully on one line in desktop rail (compact padding/gap or clean scroll; no clipped label).
   - Rows: title/meta/time/last message preview; ownership dots Info-blue `Asistente`, Warning handoff, Human indigo; selected/attention states calm, one accent per row.
   - Severe allergy attention row: 3px Danger left stripe + compact Danger soft `Alergia grave` badge paired with Warning `Espera atención`, calm row background (no flooded warning). Audit real conversation data availability; do not invent structured allergy metadata—render when real data exists and record API gap if required.
   - Thread: ownership transition banner using soft/inset styling (not saturated warning); customer white bubbles + strong border; assistant Brand Soft Fill + `✦`; compact sender/time; structured lead/reservation blocks distinct from messages; read-only/disabled composer states; send error/retry/takeover/release/notice states.
   - Context rail: collapsible header/context toggle, grouped sections with single dividers (Contacto, Cliente/relación/ciclo, Intención actual), lifecycle select, links (`Ver clientes`, `Revisar solicitud en Clientes`), no fake controls/nested cards.
3. **States (Prompts 34/35)**
   - Loading/empty/error-retry list, search no-results, filter-empty; thread loading/error/empty messages/sending/error; human-owned/handoff/assistant ownership; context loading/error/empty; mobile context dialog.
   - Preserve real polling/visibility pause, optimistic lead updates/rollback, session guard, focus return, i18n ES/EN, parent shell tests.
4. **Tests / verification**
   - Update/add `inbox.spec.ts`, `conversation-thread.spec.ts`, `health.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts`; add/maintain assertions for default selection/explicit deep link/%owner filter, no page scroll/independent columns, scroll-to-last-message, filters fit, ownership/allergy semantics, mobile flow, error/retry.
   - Dashboard typecheck/unit, ESLint changed files, token parity, `pnpm secrets`, CI full `pnpm verify`. Desktop visual QA prompts 4/34/35.

## Non-goals / deferred

No API/schema/business-logic changes/new features; no mobile redesign (#313); no unrelated Knowledge/Settings screens; no fake delivery/connection controls; no raw colors/arbitrary radii.

## Risks / edge cases

- Removing PageLayout may break existing heading/role tests and mobile sheet assumptions; update tests/heading per #341 contract.
- Auto-select can fight explicit deep links/polling/filters; only select when no valid selected conversation after successful load, use replace, guard against repeated navigation loops.
- Scroll-to-bottom effect can fire on every poll and disrupt reading older messages; scope to conversation id/initial load/selection and new own-message behavior; preserve independent column scroll.
- Allergy/handoff data may not be structured currently: avoid fake labels; use real message/lead data where present or record data-contract follow-up.
- Context drawer/mobile dialog uses native `<dialog>`; keep focus trap/return/Escape behavior and tests.

## Acceptance mapping

- [ ] Bandeja main/states match DESIGN.md/prompts 4/34/35 with #341/#330 foundations; full-height/no-page-scroll/independent columns/default selection/scroll behavior verified; ownership/allergy/status semantics truthful; all existing inbox/send/takeover/mobile/i18n tests pass/extended; CI green; no API/schema/raw-color changes.
