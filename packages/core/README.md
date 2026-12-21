# @ab/core

Pure domain logic. No I/O, no dependencies — importable from anywhere.

Public API:
- `transition(owner, action)` / `InvalidTransitionError` — the conversation state
  machine (`automated | handoff_requested | human_owned`).
- `shouldAutoRespond(owner)` — the single gate that decides whether the assistant
  may answer by itself.
- `computeMissingFields(lead, required)` / `buildMissingFieldsPrompt(missing, locale)`
  — required-field logic and the bilingual follow-up question (never delegated to a model).
- `redactSecrets(value)` — deep redaction of token/secret/password/api-key fields.

Tests: `src/*.test.ts` (state machine matrix, leads, redaction).
