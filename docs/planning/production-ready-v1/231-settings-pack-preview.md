# Plan — #231 preview/confirm business type & pack changes

## Context and evidence

- `apps/dashboard/components/settings/settings-screen.tsx`: the Business section's
  Radix `SelectField` currently calls `applyVerticalSelection(config, verticalId)`
  inside `onValueChange` and mutates the draft immediately.
- `apps/dashboard/lib/config-model.ts`: `applyVerticalSelection()` changes
  `business.verticalId`/`packVersion`, fills currency only when absent, replaces
  `lead.requiredFields` only when they still equal the previous pack defaults,
  creates `hours`/`policies` only when missing, resets the three vertical module
  flags, and enables the new pack's module. `packages/config/src/verticals.ts` is
  the pack registry source of truth.
- Existing settings E2E asserts immediate pack switching (`Tipo de negocio`,
  `Moneda`, description/vocabulary, hours/module defaults).

## Scope

Files/areas:
- `apps/dashboard/lib/config-model.ts`: add a pure preview/impact helper
  `previewVerticalSelection(config, verticalId, locale, t)` (name/structure may be
  adjusted) that returns `{ next, impacts }`; make `applyVerticalSelection()` delegate
  to it so preview and application can never drift. Impacts are typed, not free-form
  strings: vertical label from/to, pack version, currency (`set-default` vs
  `preserved`), lead fields (`replaced-default` vs `preserved-custom`),
  hours (`created` vs `preserved`), reservation policy (`created` vs `preserved`),
  vertical module flags changed, vocabulary changed, and a note that catalog items
  and other tenant data are never deleted.
- `apps/dashboard/components/settings/settings-screen.tsx`:
  - Selecting a different vertical stores only `pendingVerticalId` and opens an
    accessible `AlertDialog` preview (`pack-change-dialog`); do not call
    `updateConfig` until the user confirms.
  - Dialog content: target pack name/description, explicit “Se actualizará” vs
    “Se conservará” summary lists derived from the helper, vocabulary change
    (leads/catalog labels), impact on modules/lead fields/currency/hours/policy,
    and the preservation statement. Confirm button applies `next` via
    `updateConfig`; Cancel/Escape closes and leaves draft/config unchanged.
  - Selecting the current pack is a no-op. The `SelectField` remains controlled by
    the current config value so cancel restores/keeps the current pack visually.
    When `disabled` (JSON error/pending) the control stays disabled.
  - Previewing/opening/canceling does not mark the draft dirty, change JSON text,
    or alter save/publish/unsaved-guard semantics; confirming uses existing
    `updateConfig` and therefore existing dirty/notice/JSON sync behavior.
- i18n: `apps/dashboard/lib/i18n/messages/{es,en}.json` keys for dialog title,
  confirm/cancel, impact headings/labels, preserved/default messages, vocabulary
  message. No secret/PII in copy.
- Docs: this plan + adversarial review.

## Behavior/acceptance mapping

- Users see exactly which defaults, fields, modules, vocabulary and pack metadata
  will change or stay preserved before applying.
- Existing default-only preservation contract is unchanged; customized currency,
  lead fields, hours, policies and unknown keys are preserved; vertical module
  flags follow current behavior; catalog/knowledge/leads data is untouched.
- Cancel leaves draft/config/JSON/dirty state unchanged; confirm updates draft
  once and marks dirty; publish guard/pack requirements unchanged.
- Tests:
  - Unit (`apps/dashboard/lib/config-model.test.ts`): preview.next equals
    applyVerticalSelection result for every pack; impacts for default vs
    customized lead fields, existing/missing currency/hours/policies; unknown keys
    preserved; no mutation of input config.
  - E2E (`apps/dashboard/e2e/settings.spec.ts`): existing pack tests updated to
    open preview and confirm; add cancel test (select Restaurant, cancel, draft
    unchanged, currency/vertical stay previous, no dirty badge); add customized
    fields preserved-summary test; keyboard Escape/cancel and focus return; ES/EN
    copy check or unit/i18n check.
  - Full CI gate (`pnpm verify`) authoritative.

## Out of scope

- New vertical packs, pack schema/version changes, tenant config migration.
- Deleting/rewriting catalog, knowledge or leads data on pack change.
- Changing server publish requirements or validation rules.

## Risks / dependencies

- Settings screen is also touched by #232/#233/#234; implement #231 first.
- Keep helper pure and typed so #234 can reference the same config paths.

## Acceptance criteria mapping

- [ ] Preview identifies defaults/fields/modules/vocabulary changes before apply.
- [ ] Customized values preserved per pack-default contract; cancel no-op.
- [ ] Tests cover preview/cancel/existing pack-driven settings; CI green.
