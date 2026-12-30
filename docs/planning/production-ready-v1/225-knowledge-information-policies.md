# Plan — #225 feat(knowledge): polish Información y políticas editor labels, hints and parity with onboarding

## Context and evidence

- `apps/dashboard/components/knowledge/knowledge-information.tsx` renders structured hours/policies using `KnowledgeInformation({ locale })`; `locale` is currently unused.
- Hour block labels use raw `block.key` (`breakfast`, `lunch`, etc.) and raw open/close values; weekday labels render raw keys `mon`…`sun`. `KnowledgeInformation` uses a local `POLICY_FIELDS` for optional policies while onboarding (#221) needs the same list.
- `ensurePackHours(config)` supplies pack hours blocks; `pack.hoursBlocks` has localized labels (e.g. Desayuno/Comida/Cena) and pack currencies/vocabulary. Existing legacy CSS classes are used here; full route/design migration is tracked in #230.
- Policy textareas have no placeholder/help text; holidays/last-seating fields lack examples/hints; save draft/publish buttons exist without clear draft/published status indicator in this tab.

## Scope

- In scope: `apps/dashboard/components/knowledge/knowledge-information.tsx`, shared schedule/policy label metadata (shared with #221), ES/EN i18n messages, Knowledge E2E/unit tests.
- Out of scope: new policy fields/config schema, API changes, full ACME route migration (#230), FAQ form UX (#238), gaps workflow (#239), list filters (#224).

## Detailed implementation plan

1. **Create/reuse shared schedule + policy labelling helpers** (coordinate with #221):
   - Move `POLICY_FIELDS` metadata (keys + label keys) to a shared module (e.g. `apps/dashboard/lib/policy-fields.ts`) consumed by onboarding and `KnowledgeInformation`.
   - Extract `WEEKDAY_LABELS` (localized short/full names + stable key) and hours-block label lookup into a shared helper (e.g. `apps/dashboard/lib/schedule-labels.ts`) using `getVerticalPack(verticalId).hoursBlocks` / `ensurePackHours` block keys; use it in onboarding and KnowledgeInformation.
   - Ensure weekday visible text is localized (not raw key); screen-reader text uses localized full day name or key consistently, no duplicate/raw `mon` leakage.
2. **Polish KnowledgeInformation UI copy/labels**:
   - Replace raw `block.key` with localized pack label (`blockLabel?.[locale] ?? fallback`), display open–close values clearly; keep enabled checkbox, days group, last seating, holidays.
   - Use localized weekday labels in day checkboxes with accessible group names (`${label} · ${t("onboarding.schedule.days")}` or dedicated key).
   - Use the passed `locale` prop for pack labels/hints and ensure parent passes current locale (`KnowledgeScreen` already passes `locale`).
   - Add concise placeholders/hints (ES/EN) for:
     - last seating (`0`–`240` minutes before close);
     - holiday closures (one `YYYY-MM-DD` per line, example `2026-12-25`);
     - policy textareas (short example/hint per field or one generic hint plus placeholders, e.g. cancellation/late arrival/children/pets/parking/accessibility/dress code/takeout).
   - Ensure each input has associated `label`, `aria-describedby` hint/error ids; preserve `errorFor(...)` messages for `hours.blocks`, `policies.reservations` and policy fields (map keys if issues path uses policies.*).
3. **Draft/publish feedback parity**:
   - Reuse `useTenantConfigDraft` state `settings`/`dirty` to show concise published/draft status or dirty indicator consistent with Assistant/Settings (existing keys `settings.status.*`/`preview.config.*`), without duplicating save buttons/guards.
   - Keep existing save draft/publish buttons and validation behavior; note separate draft state from Settings/Assistant is existing behavior (not changed here).
4. **Onboarding parity**:
   - Use same shared policy/schedule helpers in #221 onboarding step; copy should say policies are editable optional fields (no “Próximamente”). Keep Knowledge tab deep-link `moreHref="/help#policies"` and add clear link from onboarding Help if needed.
5. **Tests/i18n**:
   - Unit test shared label helpers (pack blocks, weekdays ES/EN, fallback for unknown block key).
   - E2E: open Knowledge → Información y políticas; assert localized hour/day labels (no `mon`/`lunch` raw text), edit a policy/holiday/last-seating, save draft and assert PUT payload; validation/error rendering; ES/EN switch; mobile/accessibility checks.
   - Add ES/EN keys for hints/placeholders/status; `pnpm i18n:check`.

## Acceptance criteria mapping

- No raw internal keys (`mon`, `lunch`, etc.) visible; ES/EN + pack vocabulary render correctly.
- Policy/hours/holiday fields have clear guidance, accessible labels/describedby, validation remains visible.
- Copy/availability parity with onboarding (#221); existing save/publish/error/draft behavior preserved; tests + full CI green.

## Risks / rollback

- Risk: pack changes alter `ensurePackHours` blocks/hints; helper must handle missing pack blocks/unknown keys gracefully.
- Risk: duplicated label changes in onboarding/Knowledge; use shared metadata to avoid drift.
- Rollback single PR revert; no schema/API changes.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Raw keys/a11y | Weekday labels currently include `sr-only` raw keys (`mon`…) and visible labels `Lun`; plan must avoid exposing raw keys to assistive tech and ensure localized labels. | **Fixed in plan:** shared weekday labels with localized visible + accessible full names; test no raw key leakage. |
| 2 | Pack behavior | `ensurePackHours` may produce blocks with keys not covered by hard-coded labels (agency/generic vs restaurant). | **Fixed in plan:** derive labels from pack `hoursBlocks` by key, fallback to formatted/localized fallback; unit test unknown block. |
| 3 | Scope overlap | Many same files touched by #221/#230/#238. | **Fixed in plan:** #225 only extracts/reuses metadata and UI copy/hints; #221 builds shared helper first if sequenced first; #230 remains CSS/route migration; #238 separate FAQ form. |
| 4 | Data/validation | Adding hints/placeholders must not change config validation or policy field keys; issue paths need mapping. | **Fixed in plan:** keep exact `config.policies` keys and existing validation; map/display errors per existing paths; E2E save payload assertion. |
| 5 | State/feedback | Showing status from `settings` could mislead because Info tab has its own draft hook independent of Settings. | **Fixed in plan:** use existing hook's published/draft/dirty keys truthfully for this draft only; do not claim cross-screen synchronization; document/keep existing behavior. |
| 6 | Tests/i18n | No dedicated unit tests currently for these labels; ES/EN copy parity risk. | **Fixed in plan:** add helper unit tests + info tab E2E with ES/EN and `pnpm i18n:check`. |
