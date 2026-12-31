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


## Round 4 — CodeRabbit review fixes

| # | Finding | Disposition |
|---|---|---|
| 1 | PATCH capped normalizedQuestion at 500 chars while producer stores full messages, making long stored gaps unactionable. | **Fixed:** removed arbitrary max; server still normalizes/trims and rejects empty; integration test lists and dismisses >500-char stored gap. |
| 2 | Concurrent dispositions could move `resolved_at` backward because conflict update wrote captured now unconditionally. | **Fixed:** conflict update `setWhere excluded.resolved_at >= existing resolved_at`; integration test verifies a future stored cutoff is not overwritten. |
| 3 | Successful action for one gap unconditionally closed another gap's open dialog. | **Fixed:** removed success-path dialog cleanup; confirmation handlers own closing their dialog. |
| 4 | Pending action completion called stale captured `loadGaps`, potentially showing old period results. | **Fixed:** success refreshes through `loadGapsRef` updated to current loader/period. |
| 5 | Disposition guard disabled existing “Usar como pregunta” for punctuation-only normalized questions with usable sample text. | **Fixed:** preserved existing condition (`!question || pending`) for “Usar como pregunta”; disposition actions retain nonempty normalized-question guard. |
| 6 | Confirmed dismiss/link moved focus to disabled trigger, dropping focus to body. | **Fixed:** close-focus helper uses trigger if still enabled, otherwise focuses an enabled control in the gap panel. |
| 7 | Session-guard E2E could capture tenant-2 as initial session. | **Fixed:** test waits for shell/session bootstrap before switching mocked tenant (`cf98d20`). |

No further findings.
