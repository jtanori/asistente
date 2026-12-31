# Plan — #237 locked safety rules explanation + Help guidance

## Context and evidence

- `components/assistant/locked-safety-rules.tsx` renders `LOCKED_SAFETY_RULES`
  from `@ab/config` (six server-enforced categories with localized
  name/description) and a locked Badge; no Help link and minimal explanation.
- Used by `assistant-config.tsx` (Atención humana) and `onboarding-wizard.tsx`
  (behavior step); tests assert title/rules text and no configuration.
- Stale keys in both dictionaries: `assistant.unsupported.safetyTitle`,
  `assistant.unsupported.safetyDescription` (zero code references, verified);
  `assistant.unsupported.restaurantFields*` also stale and left for #243.

## Scope

- Enhance `locked-safety-rules.tsx`:
  - Keep read-only, no checkbox/toggle/input; derive categories/names/descriptions
    from `LOCKED_SAFETY_RULES` (no duplicated rule text).
  - Add concise explanation of purpose and immutability: enforced on the server
    before normal AI replies, cannot be disabled in Settings/advanced JSON/API;
    when handoff is active the rule routes to a person, otherwise safety refusal.
  - Add Help link using an existing valid anchor `/help#assistant` (with
    translated label “Más en Ayuda”); coordinate with #242 which adds/updates a
    dedicated `#safety` section and may switch this href once available.
  - Keep accessible region/section label, heading hierarchy, list semantics;
    maybe add one example per category only if sourced from existing rule
    description (avoid new claims/behavior).
- Remove `assistant.unsupported.safetyTitle` and `...safetyDescription` from ES/EN
  dictionaries after grep proving zero references; keep `restaurantFields*` for
  #243.
- Update/add E2E assertions:
  - `assistant.spec.ts` / `help.spec.ts` or onboarding: explanation/immutability
    text, Help link href works, all six real categories visible, no toggle in
    locked rules region, stale safety copy absent; ES/EN parity via i18n check;
    mobile no overflow.
- Docs: plan + adversarial review; optional Help text coordination note for #242.

## Out of scope

- Making rules configurable, changing `LOCKED_SAFETY_RULES`/matching logic/API,
  adding new safety categories, broader stale-key cleanup (#243).

## Risks / dependencies

- #242 adds deeper Help anchors; use `/help#assistant` now (already exists) so
  no broken link ships in wave 2.
- `LockedSafetyRules` is shared with onboarding; keep copy appropriate there.

## Acceptance criteria mapping

- [ ] Locked rules explain purpose/immutability and show real categories with
  working Help link.
- [ ] No toggle/fake config; stale safety keys removed with zero refs.
- [ ] Tests/E2E updated; full CI gate green.
