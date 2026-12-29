# #172 — Home restaurant metrics, pending reservations, and knowledge improvement widgets

## Metric definitions (real data only)
- **Pending reservations (`pendingReservations`)**: current open reservation requests awaiting staff action. Source: `leads` joined optionally to `contacts`; status in `new` or `contacted`; complete reservation data per #170 merge semantics (`payload || reservation`): non-empty name (reservation name → payload name → contact name), date, time/datetime and numeric party size. No date window (open queue snapshot). Confirmed (`converted`) and declined (`lost`) are excluded; incomplete leads are excluded (visible in Clientes).
- **Knowledge gaps (`knowledgeGaps`)**: distinct unanswered-question groups in the last **30 days**. Source: `events` where `type = 'knowledge.gap'` and `occurred_at >= now() - 30 days`, grouped by `payload->>'normalizedQuestion'` and `payload->>'locale'` (same grouping as `GET /api/knowledge-gaps` default range).
- **Knowledge drafts (`knowledgeDrafts`)**: current knowledge items needing review/publish. Source: `knowledge_items` where `status = 'draft'`; no time window (current snapshot).
- **Existing summary metrics remain unchanged**: open conversations (open status snapshot), automated conversations (open + owner automated snapshot), active handoffs (open + owner handoff_requested/human_owned snapshot), new leads (status new snapshot), failed messages (all-time historical), last event timestamp (max events.created_at).
- **Restaurant metrics (still unsupported)**: no real revenue/occupancy/trend data source exists; remains in disabled "Coming soon" card, not rendered as a fake card.

## Plan
- Extend `GET /api/dashboard/summary` single tenant-scoped SQL statement with `pending_reservations`, `knowledge_gaps`, `knowledge_drafts` conditional subqueries and return numbers (`pendingReservations`, `knowledgeGaps`, `knowledgeDrafts`); keep all existing fields/response compatibility.
- Add API integration test with real Postgres fixtures covering complete/incomplete/confirmed/lost leads, legacy payload reservations, draft/published/archived knowledge, recent/stale/gap-group events, and tenant B isolation.
- Update dashboard `Summary` type and Home screen:
  - Normalize missing new fields to 0 defensively for older fixtures/rollout.
  - Add Pending reservations card (link `/leads`, value + definition/empty copy) and Knowledge improvement card (gap + draft counts, `/knowledge` link, definition/empty copy).
  - Include new metrics in global empty-state detection and DataState loading/error behavior.
  - Remove reservations/knowledge from "Próximamente"; keep only unsupported restaurant metrics disabled.
- Update ES/EN copy for card titles/definitions/empty states/link labels; update Home E2E fixtures/assertions for success/empty/loading/error, links and mobile overflow.
- Keep human-attention links to `/inbox?owner=handoff_requested` and `/inbox?owner=human_owned`, new-leads/reservations to `/leads`, knowledge to `/knowledge`; respect existing tenant auth/permissions.

## Acceptance mapping
- Each metric documented with definition/source/time window/test fixture -> above + plan doc + integration test.
- No invented metrics/fake trends -> only real counts; restaurant metrics remain disabled.
- Tenant isolation/permissions -> SQL scoped by tenantId and integration test for tenant B.
- Home E2E success/empty/error + desktop/mobile accessibility -> updated/new Playwright coverage, CI authoritative.

## Implementation
- Extended `GET /api/dashboard/summary` SQL with tenant-scoped `pending_reservations`, `knowledge_gaps` (30-day grouped events), and `knowledge_drafts` columns; response keeps existing fields and adds `pendingReservations`, `knowledgeGaps`, `knowledgeDrafts`.
- Added API integration test `apps/api/test/dashboard-summary.integration.test.ts` covering complete/legacy/incomplete/confirmed/lost/invalid leads, draft/published/archived knowledge, recent/stale/grouped gap events, tenant B isolation and auth.
- Updated dashboard `Summary` type and Home screen: defensive normalization for older payloads, pending reservations card linked to `/leads`, knowledge improvement card (gaps + drafts) linked to `/knowledge`, shared loading/error/empty behavior and widget zero-state copy; unsupported restaurant metrics remain in muted Coming soon list.
- Updated ES/EN copy (910 keys) and Home E2E for new widgets, links, empty zero states, planned section changes, and 360/390 mobile overflow.

## Verification
- Local: dashboard/API typecheck; dashboard unit tests (10 files / 53 tests); `pnpm i18n:check` (910 keys); ESLint changed files; `git diff --check`. Integration suite runs in CI.
- CI: full gate pending PR creation.
