# Plan — #243 remove stale coming-soon/unused dashboard i18n keys

## Context and evidence

- Current dictionaries (`apps/dashboard/lib/i18n/messages/es.json` and `en.json`)
  still contain `assistant.unsupported.restaurantFieldsTitle/Description` and
  `assistant.unsupported.safetyTitle/Description`. The other issue-listed
  prefixes (`home.planned.*`, `knowledge.comingSoon`, `knowledge.translation.*`,
  `preview.upcoming.*`, onboarding disabled keys) are already absent from current
  dictionaries; must verify before claiming.
- Active disabled/future copy that must remain: `settings.capabilities.comingSoon`
  is used by real disabled Calendar/Payments cards (#232 keeps them).
- `scripts/check-i18n.mjs` enforces ES/EN parity; keys may be referenced
  statically or via dynamic template literals (e.g. `config.locale.*`,
  `knowledge.status.*`, `settings...`).

## Scope

- Run a conservative reference audit of both dictionaries across
  `apps/dashboard` (`*.ts`, `*.tsx`, tests, e2e, fixtures):
  - static `t("key")`/`MessageKey` references, `labelKey` strings, templates/
    dynamic prefixes; treat any key with a possible dynamic match as referenced.
  - Verify issue-listed prefixes: `assistant.unsupported.safety*` removed by #237;
    remaining `assistant.unsupported.restaurantFields*` have zero refs and are
    stale coming-soon/disabled copy → delete from both ES/EN.
  - If other listed prefixes are absent, record evidence in plan/PR rather than
    inventing deletions. Optionally delete any other key only if proven zero-ref
    and clearly stale/disabled copy (no active UI copy rewording).
  - Preserve keys intentionally used by disabled features (`settings.capabilities.
    comingSoon`, future-provider labels, etc.) and keys referenced in tests/mocks.
- Add/maintain a small guard test in `apps/dashboard/lib/i18n/i18n.test.ts` (or
  existing) asserting stale prefixes are absent (`assistant.unsupported.`,
  `preview.upcoming.`, `home.planned.`, `knowledge.comingSoon`,
  `knowledge.translation.`) and ES/EN key sets remain identical; don't make test
  brittle to active keys.
- Run `pnpm i18n:check`, targeted typecheck/lint/tests, full CI gate; no copy
  rewording/translation additions.

## Out of scope

- Rewording active copy, adding new translations, removing active disabled
  feature copy, deleting keys only referenced dynamically.

## Risks / dependencies

- Must run after #237 (removes safety keys) and #242 (final Help copy); if a key
  becomes referenced by earlier waves, keep it and record reason.
- Tests/fixtures may reference keys; scan includes `.spec.ts` and unit tests.

## Acceptance criteria mapping

- [ ] Every removed key has zero references and was stale/disabled copy; active
  keys preserved; evidence documented.
- [ ] `pnpm i18n:check` passes; no UI copy regressions; CI green.


## Implementation record (2026-12-31)

- Verified `assistant.unsupported.` only contained `assistant.unsupported.restaurantFieldsTitle/Description` (zero code/E2E references) after #237 removed safety keys; removed both from ES/EN.
- Verified other listed prefixes (`home.planned.`, `knowledge.comingSoon`, `knowledge.translation.`, `preview.upcoming.`) were already absent; added dictionary guard test preserving active `settings.capabilities.comingSoon` and future-provider copy.
