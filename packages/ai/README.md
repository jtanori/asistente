# @ab/ai

Unified conversational turn generation against an OpenAI-compatible Chat
Completions endpoint: one call classifies the message, decides the answer type,
captures lead fields and writes the reply.

Public API:
- `generateTurn({businessName, tone, defaultLanguage, supportedLanguages, maxLength, knowledge, history, text, requiredLeadFields, handoffEnabled})`
  → `TurnResult` (`language`, `intent`, `explicitEscalation`, `isLead`, `lead`,
  `answerType`, `needsHuman`, `handoffReason`, `usedKnowledgeIds`, `reply`).
  Temperature 0, strict structured output.
- `applyTurnSafety(turn, validKnowledgeIds)` — code-level safety net: filters
  unknown knowledge ids, degrades `knowledge` without a valid citation to
  `decline`, keeps `chitchat` from handing off unless explicitly requested, and
  marks decline/explicit escalation/empty reply as handoff candidates.
- `buildKnowledgeBlock(items)` — renders approved knowledge with ids and locales.
- `buildTurnSystemPrompt(input)` — prompt builder.
- `getLlmClient()`, `getLlmEndpoint()`, `getLlmModel()`, `getLlmTimeoutMs()` —
  lazy configuration getters; the client is rebuilt when key, endpoint or
  timeout change.

Environment:
- `LLM_API_KEY` — credential (required for a live call; empty throws `LLM_API_KEY is not set`).
- `LLM_ENDPOINT` — base URL of the OpenAI-compatible API, default
  `https://api.openai.com/v1`; trailing slashes are stripped and the SDK appends
  `/chat/completions`.
- `LLM_MODEL` — model name, default `gpt-4o-mini`.
- `LLM_TIMEOUT_MS` — per-request timeout in ms, default `20000`; invalid values
  fall back to the default.

Provider contract: the endpoint must support `response_format: { type:
"json_schema", strict: true }` through `zodResponseFormat` plus `temperature: 0`.
Providers that only support `json_object`, reject `temperature`, or use
different auth/paths (for example Azure OpenAI) are not compatible without a
code change.

The client has one request timeout and `maxRetries: 0` (retry is owned by the
caller's `withRetry` to avoid multiplying attempts). The package never decides
between live and offline: `apps/api/src/services/ai-service.ts` owns that policy
via `LLM_MODE` (`auto|live|offline`). With no usable key in `auto` mode the API
uses a deterministic offline gateway and logs a warning at boot. Legacy
`OPENAI_API_KEY` / `OPENAI_MODEL` are ignored (the API warns at boot).
