# @ab/ai

Classification and grounded reply generation.

Public API:
- `classify(text, requiredLeadFields)` → `Classification` (temperature 0, structured output).
- `generateReply({businessName, tone, language, maxLength, knowledge, history, text})`
  → `{reply, grounded, escalate, escalationReason, usedKnowledgeIds}` (temperature 0.3).
- `buildKnowledgeBlock(items)` / `applyKnowledgeSafety(...)` — the code-level net
  that drops unknown knowledge ids and forces escalation when a claim is ungrounded.
- `buildClassificationSystemPrompt` / `buildReplySystemPrompt` — prompt builders.

Client has a 20s timeout. With no real `OPENAI_API_KEY` the API uses a
deterministic offline gateway instead and logs a warning at boot.
