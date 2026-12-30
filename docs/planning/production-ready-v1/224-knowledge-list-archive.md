# Plan — #224 feat(knowledge): add list search/filter and archived view with restore

## Context and evidence

- `apps/dashboard/components/knowledge/knowledge-screen.tsx` loads `/knowledge` (API default `status=active`, excludes archived) and renders active items in the questions list; no search/filter controls.
- API `GET /api/knowledge` supports `status=active|draft|published|archived` and `locale=es|en` (`apps/api/src/routes/api.ts` knowledgeQuerySchema). `DELETE /api/knowledge/:id` archives (`status=archived`).
- `PATCH /api/knowledge/:id` schema allows `status` only `draft|published`; server returns conflict if publishing an archived item (“only draft knowledge items can be published”) and enforces `expectedUpdatedAt` on publish. Patching an archived item to `status: "draft"` is the safe restore path; direct archived→published is blocked.
- Conflict recovery uses `fetchKnowledgeConflictSnapshot` with active + direct lookup + archived fallback and must not merge archived records into active saved lists.

## Scope

- In scope: `apps/dashboard/components/knowledge/knowledge-screen.tsx`, possibly shared filter helper/component, ES/EN i18n, Knowledge E2E/unit tests, API integration test additions only if restore/query behavior needs documenting (no schema/API contract change expected).
- Out of scope: server-side full-text search/ranking, bulk actions, new statuses/fields, #223 tab split (coordinate ordering; can rebase), #239 gap workflow.

## Detailed implementation plan

1. **State + data loading strategy**:
   - Keep existing `items` as active/non-archived list for FAQ form, pair editor, conflict snapshots, and existing loadItems behavior.
   - Add `archivedItems: KnowledgeItem[] | null`, `archivedLoading`, `archivedError`, `archivedSeq` ref; add `loadArchivedItems()` calling `api("knowledge?status=archived")` on demand when archived view/filter selected (or when user clicks archived tab/filter), with sequence guard and retry.
   - For published/draft filters over active list, derive client-side from active `items` (active list contains both draft and published non-archived).
   - Add `statusFilter: "active" | "published" | "draft" | "archived"` (default active), `searchQuery`, `localeFilter: "all" | "es" | "en"`, `categoryFilter: "all" | string`.
   - Reset/recompute filters when items refresh; keep active count labels accurate.
2. **Filtering/search UI**:
   - Add accessible controls above the saved questions list (not inside form):
     - Search input labelled “Buscar pregunta, respuesta o categoría” (ES/EN), case/diacritic-insensitive using normalize NFD lowercase (safe for Spanish accents).
     - Status segmented/select: Activas / Publicadas / Borradores / Archivadas. Archived selection triggers archived fetch and shows archived list.
     - Locale select: Todos / Español / English.
     - Category select populated from loaded items' categories (`all` + unique sorted categories).
   - Provide “Limpiar filtros” reset when active; show filtered count and empty states: no matching results vs no archived items vs no questions yet.
   - Ensure search/filter does not break draft editing state, conflict banner, or delete/archive buttons; archived view items are read-only except restore action (and maybe view metadata).
3. **Archived view + restore**:
   - In archived view render cards/rows with question/answer/category/locale/status `Archivado` and “Restaurar” action.
   - Restore handler: guard `verifySessionBeforeWrite()`, call `PATCH knowledge/:id` with `{ status: "draft", expectedUpdatedAt: item.updatedAt }` (do not attempt archived→published because API rejects it), disable while pending, show notice “Restaurado como borrador”, refresh active and archived lists, handle 404/409/422/500 via `messageFromBody`/issues and keep item visible on failure.
   - If API rejects `expectedUpdatedAt` for archived items or status draft unexpectedly, add a focused API integration test and adjust payload per contract; do not weaken conflict checks.
   - Keep archive (`DELETE`) action available in active view; avoid showing archive or edit in archived view.
4. **Interaction with #223 tabs**:
   - Implement after #223 if possible or ensure merge order: filters live in “Preguntas” tab; pair editor/translations remain separate; archived view only in questions tab (or status filter there). Preserve tab guard logic.
5. **Tests**:
   - Unit tests for pure filter helper (search case/diacritics, status/locale/category combination, empty).
   - Dashboard E2E: mock `GET knowledge` active + `GET knowledge?status=archived`; test search/accent/category/locale/status filters, counts/empty/reset, archived load/error/retry, restore success (PATCH body asserts `status:"draft"` + expectedUpdatedAt; archived list updates and item appears as draft in active), restore error handling, mobile layout/accessibility labels.
   - API integration: if not already covered, add archived PATCH→draft restore test with tenant isolation/conflict expectations; run via CI.

## Acceptance criteria mapping

- Search/filter by text/status/locale/category with accessible empty/reset states and accurate active/archived separation.
- Archived view loads real archived data, displays safe status, restores as draft via validated PATCH with session/conflict/error handling.
- No API schema/tenant isolation/PII regression; existing conflict/draft/unsaved tests remain green; full CI gate and ES/EN parity pass.

## Risks / rollback

- Risk: archived fetch overwrites active `items` used by conflict recovery/pair editor; mitigated by separate state/ref.
- Risk: restoring archived directly to published would fail server validation; plan explicitly restores as draft and documents notice.
- Risk: search normalization regex/Unicode issues; implement simple safe `toLocaleLowerCase` + NFD stripping and unit test.
- Rollback single PR revert; no migration.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | API contract | Plan initially might assume archived→published restore; API blocks publishing archived items and only allows draft/published statuses with expectedUpdatedAt. | **Fixed in plan:** restore via PATCH `status:"draft"` + `expectedUpdatedAt`, show “restaurado como borrador” notice; note API integration test. |
| 2 | Data integrity | Fetching archived into `items` would contaminate active list, pair editor, and conflict recovery. | **Fixed in plan:** keep separate `archivedItems`/loading/error/sequence; active `items` unchanged; test. |
| 3 | Security/tenant | Restore/archive writes must keep tenant scoping, session guard, audit/conflict semantics. | **Fixed in plan:** use existing authenticated proxy PATCH/DELETE + `verifySessionBeforeWrite`; no API bypass; API integration verifies tenant isolation. |
| 4 | Edge cases | Filtering by published/draft via server status query could trigger unnecessary requests and lose pair data; archived load failures need retry without clearing active view. | **Fixed in plan:** client-side published/draft/locale/category/text filters on active loaded items; lazy archived fetch with separate error/retry/sequence guard. |
| 5 | Accessibility/i18n | Filter controls need labels, empty states, keyboard/mobile layout; category values localized/raw data. | **Fixed in plan:** labelled Select/Input controls, reset button, E2E accessibility/mobile checks, ES/EN keys parity. |
| 6 | Scope | Bulk restore/search API or analytics could creep in. | **Rejected/deferred:** client-side filters over existing API data only; no bulk/ranking/new endpoints unless a test proves minimal API fix necessary. |
