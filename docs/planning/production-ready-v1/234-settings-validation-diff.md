# Plan — #234 validation jumps and draft-vs-published summary

## Context and evidence

- `settings-screen.tsx` renders `SettingsErrorSummary` (token `Alert` wrapper in a
  focusable div, `role="alert"`) from `issues` and focuses it when issues appear;
  issues come from client `validateClient` and server 422 `issuesFromBody`.
- `SettingsLayout` renders each section as a `PageCard` with `id={section.id}`,
  plus sticky save bar and header actions; fields are `FormField`/`SelectField`
  children inside sections. Several validated paths are **not editable on
  Settings**: `hours.*`, `policies.reservations` (Knowledge → Información),
  `assistant.*` and `modules.*` (Assistant tabs).
- `useTenantConfigDraft` exposes `settings` (latest published/draft raw config +
  versions), `config` current editor config, `buildPayload` canonicalizer and
  dirty state; `published` may be `null` for a first-time tenant.

## Scope

### A. Validation issue navigation

- Add a pure mapping module (e.g. `apps/dashboard/lib/settings-issues.ts`) that
  maps issue paths to:
  - on-page section id (`negocio`, `avisos`, `integraciones`, `estado`, `cuenta`,
    `avanzado`) and field path selector;
  - off-page route for paths not on Settings:
    - `hours.*`, `policies.*` → `/knowledge?view=information`;
    - `assistant.fallback` → `/assistant?tab=si-no-sabe`;
    - `assistant.*` (e.g. maxReplyLength) → `/assistant?tab=personalidad`;
    - `modules.humanHandoff` → `/assistant?tab=atencion-humana` or
      `/assistant?tab=personalidad` (choose personalidad where capability module
      checkbox lives; link to `/assistant?tab=personalidad`);
    - unknown paths → no navigation (plain text issue remains).
- Add stable field anchor attributes on settings form wrappers (e.g.
  `data-field-path="business.name"`, etc.) using explicit attributes passed to
  `FormField`/`SelectField` wrapper, without changing `FormField`'s generated ids or
  existing label/error associations. For fields with grouped paths
  (`hours.blocks`, `policies.reservations`, `modules.*`, etc.) map prefix.
- Update `SettingsErrorSummary` to render each issue as:
  - on-page known path: `<button type="button">` labeled with existing
    `issueLabel()` text that scrolls the section into view (respect reduced
    motion) and focuses the matching field control (`input`, `textarea`, `button`
    combobox trigger, checkbox); fallback to section heading/container if control
    absent; not changing validation data; keep `role="alert"`/focus summary initial
    behavior and existing E2E text (`Nombre del negocio: ...` etc).
  - off-page path: `GuardedLink` with same label + destination; clicking while
    dirty goes through existing unsaved-change dialog.
  - unknown path: plain text (or non-interactive span).
- Preserve keyboard interaction, focus-visible rings, no nested interactive
  elements, and section scroll/active state in `SettingsLayout`.

### B. Draft-vs-published summary

- Add pure helper (in `settings-issues.ts` or `settings-diff.ts`) that normalizes
  published config with `normalizeLoadedConfig` and compares canonical
  `buildPayload` objects for current editor `config` vs published config.
  Compare top-level sections/keys:
  `business`, `assistant`, `modules`, `lead`, `handoff`, `notifications`,
  `hours`, `policies`, `retentionDays`, and unknown top-level keys grouped as
  “Otra configuración”. Return changed section ids + localized label keys; do not
  include field values/PII in the summary.
- UI placement: compact read-only summary panel in Settings feedback/header area
  (above sections, near status badges) labeled e.g. “Cambios respecto a lo
  publicado”:
  - published config missing (`settings.published === null`): show
    “Aún no hay configuración publicada” empty state, no false diff list;
  - published present and equal: “Sin cambios respecto a lo publicado”;
  - changed: list of changed section labels as readable badges/list (not color
    only), count; update live as editor/JSON changes, reset on discard/publish;
  - works with draft saved version + unsaved edits; publishing refreshes
    `settings.published` and summary becomes empty.
- No new API; no diff of secrets because only section names are shown. Keep
  existing header version badges/actions.

## Tests

- Unit (`settings-issues.test.ts`/`settings-diff.test.ts`): path mapping
  (on-page/off-page/unknown/prefixes), canonical diff ignores empty optional
  defaults/unknown ordering, handles no published/equal/changed/unknown keys, no
  mutation.
- E2E `settings.spec.ts`: validation summary issue click focuses field and scrolls
  section (e.g. business.name, timezone, owner alert phone, webhook URL); off-page
  issue links to Knowledge/Assistant and crosses unsaved guard; draft-vs-published
  summary shows no-published → changed sections → unchanged after publish; discard
  resets; ES/EN parity; mobile layout/no overflow; existing error summary text and
  save/publish/unsaved tests preserved.
- Full CI gate.

## Out of scope

- Backend audit/history APIs, field-level version compare, changing publish
  validation rules, exposing values in summary.

## Risks / dependencies

- Implement after #231–#233 so Settings DOM/field copy stabilizes; keep field
  paths in a single mapping module and cover every path produced by
  `validateClient` and server schema.
- Existing `FormField` clone behavior must not be broken; use wrapper data attrs.

## Acceptance criteria mapping

- [ ] Activating a validation issue focuses/scrolls to relevant field/section
  (or the owning screen for off-page paths).
- [ ] Draft-vs-published summary accurately reflects changed sections and handles
  no-published/empty states.
- [ ] Tests cover validation navigation/diff summary; ES/EN parity; CI green.
