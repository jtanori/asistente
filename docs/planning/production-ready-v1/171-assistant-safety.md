# #171 — Assistant locked safety rules, restaurant capture fields and preview scenarios

## Scope lock
Shared safety contract in `@ab/config`; server enforcement in the API pipeline and read-only preview; dashboard Assistant/onboarding read-only safety surfaces and preview scenarios; restaurant capture field alignment (`time`, optional `area`/`notes`) across config/AI/preview/leads payload. No catalog (#169), no new vertical packs (#210/#211), no new LLM provider, no editable safety rules, no real WhatsApp messages.

## Plan
- **Locked safety rules (`packages/config/src/safety.ts`)**:
  - Immutable `LOCKED_SAFETY_RULES` with stable ids and ES/EN names/descriptions: allergies/medical food safety, large groups (>8), private events/catering, reservation changes/cancellations, complaints/food-safety/refunds, sensitive topics (press/suppliers/jobs).
  - Deterministic `matchLockedSafetyRule(text)` normalization + ES/EN patterns; large-group numeric parsing (>8; “more than/over/más de” threshold handled); no config flag can disable them and advanced JSON cannot turn them off.
- **Server enforcement (`apps/api/src/services/locked-safety.ts` + copy)**:
  - Build deterministic safety `TurnResult` with safe rule-specific copy ES/EN, `answerType: "decline"`, `needsHuman: true`, `explicitEscalation: true`, `handoffReason: "safety_<id>"`, `intent: complaint|escalation_request`, no citations, no lead.
  - Precedence: locked safety runs before explicit-escalation/chitchat fast path and before the LLM in both live pipeline and preview. If handoff enabled, request handoff with `safety_<id>`; if disabled, send honest no-handoff safety copy and never promise a person. Safety matches are not recorded as knowledge gaps and do not create leads.
  - Post-LLM safety net: if model extracts `partySize > 8` (or returns allergy safety text?) on a non-matched message, override with locked large-group escalation before lead persistence. Ensure no fake confirmation/replies.
  - Preview response adds `safetyRule: string | null`; preview skips AI/capacity when safety matched and returns tier 0 metadata + wouldHandoff based on config.
- **Restaurant capture fields**:
  - Add `time` to core `LeadField`/`LeadDraft`/config `leadFieldSchema`, dashboard `LEAD_FIELDS`, Assistant/onboarding required-field checkboxes, missing-field prompt copy, labels/i18n.
  - Extend AI lead schema/prompt with optional `time`, `area`, `notes` (nullable/optional, never guessed); map through `leadDraftFromTurn`, preview response/UI, offline extraction, and persisted lead payload. Existing #170 reservation normalization already reads `time`, `area`, `notes`; missing values remain truthful.
  - Update lead payload formatting order/labels so time/area/notes show in leads/inbox context.
- **Preview scenarios and Assistant/onboarding surfaces**:
  - Add 4 quick-fill scenario chips in `PreviewTab`: hours, vegetarian options, reservation request, allergy safety. Keep filler-only behavior (user sends; no auto-send, no real WhatsApp/save).
  - Show localized locked safety rule badge/reason in preview metadata; show lead time/area/notes.
  - Replace Assistant/onboarding disabled "safety rules" blocks with a read-only shared `LockedSafetyRules` component listing active rules (cannot disable); remove disabled restaurant-fields block (fields now live in Reservas), remove PreviewSheet/onboarding step 6 "upcoming scenarios" blocks now that scenarios exist; update module note text.
  - Keep preview rate limit, tenant isolation, config draft/publish resolution, and local-only behavior unchanged.
- **Tests**:
  - `@ab/config` unit tests for locked rule matching (allergies/vegetarian non-match, large-group threshold, private events, reservation changes, complaints, sensitive, ES/EN), immutability.
  - `@ab/ai` schema/prompt/turn tests for optional fields and instructions.
  - API preview unit tests: locked safety before AI/fast path, no AI/capacity call, handoff enabled/disabled copy, precedence over explicit escalation, `safetyRule` metadata, post-LLM large group override; integration preview/pipeline test for live safety reply/handoff/no gap/no lead and tenant isolation/preview rate limits retained.
  - Dashboard unit/E2E: new `time` lead field, locked rules visible/read-only in Assistant/onboarding, preview scenario chips + safety metadata + new lead fields, old disabled placeholders removed; i18n parity and CI full gate.

## Acceptance mapping
- Safety rules server-enforced and not tenant-disableable -> deterministic API pre-check + post-turn override + read-only UI.
- Capture/preview fields align with leads/config and stay truthful when missing -> `time` configurable; `time/area/notes` optional capture mapped to #170 reservation/payload, preview shows values/missing fields.
- Preview scenarios show source/intent/language/handoff/missing fields without sending real messages -> scenario chips + metadata/safety reason + existing local preview.
- Existing assistant/preview tests green; new contract tests cover safety precedence/restaurant fields; unsupported future scenarios disabled/omitted -> remove only now-supported placeholders, leave catalog/other verticals out of scope.
- i18n ES/EN and CI full gate.

## Implementation
- Added immutable `LOCKED_SAFETY_RULES` + deterministic bilingual matcher in `packages/config/src/safety.ts` (allergies/medical, large groups >8, private events/catering, reservation changes, complaints/food safety/refunds, sensitive press/supplier/jobs), exported from `@ab/config`; no config toggle exists.
- Added `apps/api/src/services/locked-safety.ts` and safety copy in `apps/api/src/copy.ts`: pre-LLM safety check runs before fast path/LLM in live pipeline and preview; rule-specific replies and `safety_<id>` handoff reasons; handoff-disabled copy never promises a person; post-LLM `partySize > 8` override; safety matches skip LLM/capacity, knowledge gaps and lead persistence.
- Preview response exposes `safetyRule`; dashboard preview metadata localizes safety rule/reason and displays lead `time`/`area`/`notes`; preview adds quick-fill restaurant scenarios (hours, vegetarian, reservation, allergy) and removes old disabled placeholder blocks from PreviewSheet/onboarding try step.
- Extended capture contract: `time` added to `LeadField`/config/dashboard required-field checkboxes and missing-field prompt; optional `time`/`area`/`notes` added to AI schema/prompt/offline extraction/turn mapping/preview/persisted lead payload and leads/inbox formatting labels.
- Assistant Atención humana and onboarding step 5 now show shared read-only `LockedSafetyRules`; removed disabled restaurant-fields/safety placeholders and updated module note text.
- Added unit tests for config safety matcher, AI prompts/schema, API safety service/preview and dashboard config normalization; added live pipeline integration coverage for locked safety precedence/handoff/no-handoff/post-LLM large-group override.
- Updated Assistant, onboarding and preview E2E specs plus ES/EN copy.

## Verification
- Local: package typechecks/tests for config/core/ai, API/dashboard typecheck/unit, i18n check, ESLint, `git diff --check`; integration/E2E full gate in CI.
- Round 1 review fixes: preserved post-LLM safety copy with handoff disabled, punctuation-preserving offline time extraction, qualified rule copy, broader ES/EN wording coverage and constrained false-positive rules.
- CI: full gate pending PR creation.
