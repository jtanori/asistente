# #171 — Adversarial review: assistant safety rules, capture fields and preview scenarios

## Plan reviewed
- See `docs/planning/production-ready-v1/171-assistant-safety.md`.

## Findings and dispositions
- **Safety precedence/no bypass:** Locked rules run before fast-path/LLM in both live pipeline and preview; advanced JSON has no safety toggle. Deterministic patterns could miss paraphrases, so we add a post-LLM `partySize > 8` override and prompt rules warning not to confirm medical/allergy safety; server code remains authoritative. **Pass.**
- **False positives:** Vegetarian/vegan questions must not trigger allergy escalation. Patterns target allergy/medical terms, large-group counts >8, explicit reservation modifications, complaints/refunds, private events/catering, press/suppliers/hiring; tests include vegetarian non-match and boundary 8 vs 9. **Pass.**
- **Handoff-disabled truthfulness:** When handoff is disabled, reply with honest no-handoff safety copy, do not promise a person, do not create handoff; preview `wouldHandoff=false`. **Pass.**
- **Lead/capture compatibility:** Existing `LeadField` union extended only with `time`; existing configs without `time` remain valid. Optional `area`/`notes` use optional/nullable schema so existing fixtures/models remain valid; no invented values when missing. `leadDraftFromTurn`/payload/preview share mapping. **Pass.**
- **Preview isolation/rate limits:** Safety path bypasses LLM/capacity but stays inside authenticated preview endpoint and existing rate limiter; response shape adds `safetyRule` without breaking existing fields. Existing draft/published resolution and no-side-effects behavior remain. **Pass.**
- **E2E/UI regressions:** Removing disabled blocks will change assertions in assistant/onboarding specs; update them to assert real read-only safety rules and scenario chips. Preview mock fixtures need default metadata fields; existing preview tests remain valid. **Pass.**
- **Scope:** No catalog/other verticals/new providers/real WhatsApp; only safety, capture fields and preview scenarios. **Pass.**
- **Tests:** Unit tests for config matcher, AI schema/prompt, API preview/pipeline safety, dashboard/E2E updates; i18n parity and CI full gate. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Implemented as planned; safety rules are server-authoritative and immutable in tenant config.
- Added vegetarian non-match and 8-vs-9 threshold tests to guard against false positives.

## Round 1 review fixes
- Preserved deterministic safety replies after a post-LLM large-group override when handoff is disabled in both preview and live pipeline; generic decline copy only applies to non-safety turns. **Fixed; unit coverage added.**
- Offline lead extraction now reads time from punctuation-preserving original text so `19:30` / `7:30 pm` keep minutes and AM/PM. **Fixed; regression tests added.**
- Qualified locked safety rule copy to distinguish mandatory safety handling from active human handoff (disabled handoff returns a safety refusal). **Fixed in config metadata and UI description.**
- Reservation-change patterns accept common determiners (`la`, `una`, `el`, `the`, `our`, `a`, etc.). **Fixed with ES/EN regressions.**
- Complaint/allergy patterns accept plural forms and British `coeliac`. **Fixed with regressions.**
- Constrained sensitive-topic patterns to employment/press/supplier context, avoiding `resume the booking` and ordinary `trabajo` false positives. **Fixed with regressions.**
- Hardened large-group matching against dates/times/prices while preserving valid `Mesa para 12`; removed ambiguous English hint `a` so `Quiero catering a domicilio` stays Spanish. **Fixed with regressions.**
