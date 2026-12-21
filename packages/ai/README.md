# @ab/ai

Classification and grounded reply generation against an OpenAI-compatible
Chat Completions endpoint.

Public API:
- `classify(text, requiredLeadFields)` → `Classification` (temperature 0, structured output).
- `generateReply({businessName, tone, language, maxLength, knowledge, history, text})`
  → `{reply, grounded, escalate, escalationReason, usedKnowledgeIds}` (temperature 0.3).
- `buildKnowledgeBlock(items)` / `applyKnowledgeSafety(...)` — the code-level net
  that drops unknown knowledge ids and forces escalation when a claim is ungrounded.
- `buildClassificationSystemPrompt` / `buildReplySystemPrompt` — prompt builders.
- `getLlmClient()`, `getLlmEndpoint()`, `getLlmModel()` — lazy configuration
  getters; the client is rebuilt when the key or endpoint changes.

Environment:
- `LLM_API_KEY` — credential (required for a live call; empty throws `LLM_API_KEY is not set`).
- `LLM_ENDPOINT` — base URL of the OpenAI-compatible API, default
  `https://api.openai.com/v1`; trailing slashes are stripped and the SDK appends
  `/chat/completions`.
- `LLM_MODEL` — model name, default `gpt-4o-mini`.

Provider contract: the endpoint must support `response_format: { type:
"json_schema", strict: true }` through `zodResponseFormat` plus the
`temperature` values above. Providers that only support `json_object`, reject
`temperature`, or use different auth/paths (for example Azure OpenAI) are not
compatible without a code change.

Client has a 20s timeout and one immediate SDK retry. The package never decides
between live and offline: `apps/api/src/services/ai-service.ts` owns that policy
via `LLM_MODE` (`auto|live|offline`). With no usable key in `auto` mode the API
uses a deterministic offline gateway and logs a warning at boot. Legacy
`OPENAI_API_KEY` / `OPENAI_MODEL` are ignored (the API warns at boot).
