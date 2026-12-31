# Adversarial review — #239

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Storing normalized question text in a new table duplicates customer question text/PII and expands retention surface. | **Fixed in plan:** store only SHA-256 `gap_key` + locale/status/link/actor; no question text in dispositions/audit; retention cleanup added and documented. |
| 2 | Resolved/dismissed gap permanently hidden could mask newly occurring customer demand. | **Fixed in plan:** disposition suppresses events up to `resolved_at`; later events make gap open again; tests cover reopen behavior. |
| 3 | Link action could link cross-tenant/unpublished/wrong-locale FAQ or leak existence via errors. | **Fixed in plan:** API validates tenant, `published` status and locale; tenant-missing returns opaque 404/422; integration isolation tests. |
| 4 | GET open-only changes counts silently or allows fake optimistic disappearance. | **Fixed in plan:** contract documents open-only response/count semantics; UI waits for API success then reloads gaps; errors keep gap visible; tests. |
| 5 | Issue explicitly requires contract approval before schema/API; coding directly would violate gate. | **Fixed in plan:** explicit approval gate before migration/API; fallback is contract doc only; review required. |
| 6 | Migration/retention conventions (Drizzle journal/snapshot, `retention.ts`) easy to miss. | **Fixed in plan:** follow existing migration/journal snapshot pattern; add retention deletion and tests/doc. |

## Round 2

Re-checked privacy/retention, reopen semantics, tenant isolation, contract
approval gate, UI error/empty behavior and audit failure handling. No further
findings. Implementation may start only after contract approval.


## Round 3 — approved contract decisions and scope amendment

- Counts include all events in the window for open keys (approved).
- Dismiss requires confirmation (approved); UI closes confirmation and waits for
  server success before reloading gaps, with errors keeping the gap visible.
- Null-locale gaps may link to any published same-tenant FAQ (Option A); the
  picker shows locale labels, while locale-specific gaps require locale match.
- Home summary `knowledgeGaps` synced to open-gap semantics in the same PR
  (scope amendment); integration tests cover hide/reopen behavior.
- Disposition retention uses `resolved_at` with the existing tenant retention
  cutoff and audit count; no raw question text in dispositions or audit details.

No further findings.
