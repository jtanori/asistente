# ADR-004: Knowledge audit containment policy

- **Status:** accepted
- **Date:** 2026-12-24
- **Issue:** #80
- **Context:** Knowledge mutations (`POST`/`PATCH`/`DELETE /api/knowledge`) previously wrote the knowledge row and `audit_logs` row in one transaction. If the audit insert failed, the whole transaction rolled back — including archive/unpublish, leaving a live FAQ eligible for the assistant and with no alert or reconciliation path. A full outbox/worker (guaranteed delivery for every audit row) is more infrastructure than V1 needs.

## Decision

Use a **hybrid containment-first policy**:

1. **Containment/admin transitions** stay fail-open with durable fallback metadata:
   - `DELETE /api/knowledge/:id` (archive);
   - **status-only** `PATCH` transitions that reduce exposure or administer archived state: `published -> draft`, `published -> archived`, `archived -> draft`, and any transition to `archived`. A mixed content+status patch is not containment and stays fail-closed.
   - The mutation transaction commits even if `writeAudit` fails. The audit insert runs in a nested savepoint; on failure the savepoint is rolled back, a durable `events` row (`type = 'audit.write_failed'`) is attempted in its own savepoint, and the containment mutation commits.
   - The fallback event contains only allow-listed operational metadata (`tenantId`, `actorUserId`, `action`, `entityType`, `entityId`, optional field names, `reason`, safe `errorName`/`errorCode`, `requestId`, `occurredAt`) — never FAQ question/answer/category/locale content.
   - The event key uses a per-attempt UUID nonce (`nil` collision with a caller-repeated `x-request-id`); `requestId` is kept in the payload for correlation. The insert reports whether a row was actually inserted, and the alert log includes allow-listed field names for reconciliation.
   - If the fallback event insert also fails, containment still commits and the API emits a structured `[ALERT] audit.write_failed` log (no content/PII).
2. **Non-containment mutations** stay **fail-closed**:
   - `POST /api/knowledge` (create), content edits, and `draft -> published` publishing roll back completely if audit persistence fails, log `[ALERT] audit.write_failed`, and return an error. No unaudited state is created.
3. **No outbox/worker/migration in V1.** If guaranteed eventual delivery for every audit row becomes a requirement, an outbox with retry worker can be introduced as a separate follow-up.

## Implementation notes

- Nested Drizzle transactions (`tx.transaction(...)` on postgres-js) are used as savepoints; this isolates an audit-insert failure without aborting the outer transaction.
- The fallback event type is `audit.write_failed` in the existing `events` table (no schema migration).
- Policy classification is centralized in `apps/api/src/services/knowledge-audit.ts` (`isContainmentKnowledgeChange` requires a status-only patch) and covered by unit tests.
- Operator verification/reconciliation is documented in `docs/deployment/operations-runbook.md` and `docs/operations/useful-queries.md`.

## Consequences

- Archiving/unpublishing a knowledge item cannot be blocked by an audit-only outage; the FAQ leaves assistant eligibility and operators have a durable fallback event + alert log.
- A containment action may temporarily lack its canonical `audit_logs` row; reconciliation is manual using the fallback event and runbook. This is the explicit trade-off for V1.
- A full database outage still blocks all mutations (including audit/event writes); this policy does not claim availability during a total DB outage.
- Creating/editing/publishing remain auditable or fail, preserving the canonical audit trail for non-containment changes.

## Out of scope / follow-up

- Transactional outbox + worker/retry with guaranteed audit delivery.
- Automatic reconciliation into `audit_logs`.
- Applying the same fail-open policy to auth/handoff/legal/tenant audit writes.
