# Knowledge gaps and dispositions

## What is stored

When the assistant cannot answer from published knowledge, the pipeline writes a
`knowledge.gap` event (`events` table, payload contains the question, normalized
question and locale, retained for the tenant's `retentionDays` window).

The Knowledge → Unanswered questions screen groups those events by normalized
question + locale. A maintainer decision about a group is stored in
`knowledge_gap_dispositions`:

- key: `(tenant_id, gap_key)` where `gap_key` is the SHA-256 hex digest of
  UTF-8 `normalizedQuestion`, a NUL byte, and `locale` (empty string for no
  locale);
- status: `resolved`, `dismissed`, or `linked`;
- optional `knowledge_item_id` for `linked` (same tenant, published, matching
  locale when the gap has one; null-locale gaps may link to any published FAQ
  of the same tenant);
- `resolved_by`, `resolved_at`, timestamps.

No raw question text is stored in dispositions or audit details. Audit actions
are `knowledge_gap.resolved`, `knowledge_gap.dismissed` and
`knowledge_gap.linked`, with `entityType = knowledge_gap` and the hash as
`entityId`.

## Open/reopen behavior

A disposition suppresses events with `occurred_at <= resolved_at`. A gap is
open again when at least one event for the same key occurred after
`resolved_at`. Counts for an open gap include all matching events in the
selected window (`days` query parameter). `GET /api/knowledge-gaps` returns only
open gaps; the Home summary's 30-day knowledge-gap count uses the same rule.

## API

- `GET /api/knowledge-gaps?days=7|30|90` — tenant-authenticated; returns only
  open gaps.
- `PATCH /api/knowledge-gaps/disposition` — body:
  `{ normalizedQuestion, locale: "es" | "en" | null, disposition, knowledgeItemId? }`.
  Returns `{ ok: true, disposition, linkedKnowledgeItemId? }`; 422 for
  validation issues, 404 for missing/cross-tenant linked FAQ, 401 unauthenticated.

## Retention

`apps/api/scripts/retention.ts` deletes messages, events **and** dispositions
older than each tenant's configured `retentionDays` window (default 90, minimum
7) using `resolved_at` for dispositions, and records counts in the
`retention.run` audit entry.
