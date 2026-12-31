# Plan — #273 catalog CSV import phase 1 + tools roadmap

## Context and evidence

- Catalog API (`apps/api/src/routes/api.ts`) has tenant-scoped CRUD with `zod`
  schemas: `name` 1..120, `category` 1..48, `description` <=1000, `price` 0..
  9_999_999 (stored cents), `currency` 3 uppercase, `available` boolean,
  `servicePeriod` <=64, `dietaryTags`/`allergens` <=30 tags of <=40 chars,
  `allergensReviewed` boolean, `seasonalUntil` valid date; audit logs per action.
  Global Fastify `bodyLimit` is 100KB; auth via tenant JWT; no CSV parser dep.
- `/catalog` (`catalog-screen.tsx`) supports CRUD/forms/cards and accepts empty
  allergens as `Desconocido`/`Unknown`; #241 adds filters/bulk.
- Roadmap: Excel, Google Sheets, PDF/photo extraction + other catalog tools need
  follow-up issues before phase 1 ships.

## Phase 1 contract (CSV)

- **Format/template:** UTF-8 (strip BOM), RFC 4180 CSV with header row; canonical
  headers (documented, case-insensitive trim, exact set):
  `name,category,description,price,currency,available,service_period,dietary_tags,allergens,allergens_reviewed,seasonal_until`.
  Comma delimiter; quoted fields may contain commas/newlines/escaped quotes.
  `dietary_tags`/`allergens` use semicolon-separated values (`tag1;tag2`);
  `available`/`allergens_reviewed` accept empty (defaults true/false? define:
  available empty→true matching API default; allergens_reviewed empty→false),
  `true/false` (case-insensitive); price decimal dot, empty→null; currency optional
  empty→tenant effective config currency/pack default? Define server uses tenant
  effective config (`configVersions` draft/published or default MXN) for missing
  currency? Simpler: empty currency→"MXN" matching API default; but tenant config
  currency could differ; prefer effective config currency fallback with documented
  behavior; tests. Keep simple deterministic: optional currency defaults to
  current effective config `business.currency` else pack default/MXN; document.
  Request body JSON `{ csv: string, duplicatePolicy?: "skip"|"append"|"merge" }`
  for preview/commit; canonical headers; no file multipart.
- **Parser service:** `apps/api/src/services/catalog-csv.ts` (pure, tested) parses
  RFC4180, rejects malformed/unclosed quotes, wrong column counts, unknown or
  duplicate/missing headers, invalid UTF-8/NUL? size/row guards:
  - Max CSV bytes 200_000 (~256KB); max rows 300; max columns 11; route bodyLimit
    512KB JSON overhead; max field lengths match existing zod schemas; return row
    line numbers and field-level issues; never log raw CSV/row PII.
  - Validate each row using shared catalog validation schemas (reuse/export
    schemas or map to equivalent zod) after mapping; parse allergens/dietary tags
    arrays; blank allergens stays `[]` and `allergensReviewed` default false,
    preview/UI labels remain `Desconocido`/`Unknown`; never auto-mark reviewed or
    claim “sin alérgenos”.
  - Duplicate key normalized `(name.casefold/trim, category.casefold/trim)`
    against existing tenant catalog items (`select` lightweight map) and earlier
    rows in file; return `duplicate: { kind: "existing"|"file", row?/itemId? }`.
  - duplicate policies: `skip` skips duplicate rows (report skipped); `append`
    inserts every valid row regardless of duplicates; `merge` updates existing
    matched item (full mapped row values, keeping id/createdAt; audit updated) and
    for within-file duplicate rows updates the just-created/merged row? Define:
    merge with within-file duplicates uses last row for same key? Safer: treat
    within-file duplicates as invalid/needs resolution under merge/skip? Let's
    define clear: within-file duplicate rows are skipped for `skip`, and for
    `merge` later row updates the same target (deterministic last-wins) or is
    flagged; simpler avoid silent last-wins: mark within-file duplicates as
    `duplicate` and with `skip`/`merge` skip later rows, with `append` insert;
    document. For existing duplicates: skip/merge/append as above.
- **API endpoints** (add route module or in `api.ts` alongside catalog, auth
  tenant):
  - `POST /api/catalog/import/preview`: body `{ csv }`; parse/validate/build
    preview `{ ok, summary:{total, valid, invalid, duplicates}, rows:[{line,
    data?, issues?, duplicate?}], template? }`; no DB writes; 422 for malformed
    CSV/header/limits? Return 422 `{ error:"import_invalid", issues }` for
    malformed/header/too large? 413 for size; 429 rate limited; 401 unauth.
  - `POST /api/catalog/import/commit`: body `{ csv, duplicatePolicy }`; re-parse/
    revalidate server-side (never trust preview); if any invalid rows or policy
    invalid → 422 with preview/issues, zero writes; execute all valid operations
    in one `db.transaction` (inserts/updates in row order), write audit per item
    (`catalog.item_created`/`catalog.item_updated` with `{source:"csv_import"}`)
    plus optional overall `catalog.imported`? Keep per-item existing actions +
    one `catalog.import_committed` summary `{created,updated,skipped}`? Audit
    requirements: include per-item and summary; no PII beyond existing catalog
    audit name/category maybe fine; return `{ ok:true, summary, items? }`;
    rollback all on any DB error; no partial silent writes.
  - Per-tenant/user in-memory rate limiter following assistant-preview pattern
    (e.g. 20 preview+commit/min) or route rateLimit; return 429 Retry-After;
    test limiter unit/reset helper.
- **UI `/catalog`:**
  - Add “Importar CSV” button to PageLayout actions (next to Add/Refresh) opening
    a token `PageCard`/dialog panel `data-slot="catalog-import"`; not auto-import.
  - Controls: downloadable template button (client-generated CSV with canonical
    headers + one illustrative row; unit test content), file input
    `accept=".csv,text/csv"` reading text under client size cap + textarea paste,
    duplicate policy SelectField (Omitir duplicados default / Agregar / Fusionar
    actualizar existentes) with short explanation, “Vista previa” button.
  - Preview results: summary counts, row table/list (responsive, mobile
    cards/scroll) with line number, name/category/price, badge valid/invalid/
    duplicate, field issues text; accessible alerts; preview invalidated when CSV
    or policy changes; “Confirmar importación” enabled only with successful
    preview, valid rows >0, no invalid rows (or allow valid rows ignoring invalid?
    issue says no partial silent writes and surface row errors; choose: commit
    blocked while any invalid row exists, user fixes CSV; duplicates okay per
    policy) and pending false; confirm calls commit API with same CSV/policy;
    errors show Alert and keep preview; success notice with counts, close panel
    and refresh catalog; no optimistic list mutation.
  - Preserve existing CRUD/allergen/price/unknown semantics and filters (#241);
    mobile no horizontal overflow; ES/EN copy parity; template headers remain
    canonical English (documented data format, not UI language).
- **Roadmap docs/follow-ups:** before shipping phase 1, create follow-up issues
  (or document exact split with titles/order) for:
  1. Excel `.xlsx` import reusing preview/validation pipeline (phase 2),
  2. Google Sheets read-only/OAuth picker with permission errors (phase 3),
  3. PDF/photo AI-assisted extraction into review queue (phase 4, human confirm,
     allergen flags),
  4. catalog tools: duplicate/copy item/category, reorder categories/items,
     multi-locale ES/EN translation coverage, service-period/seasonal
     archive/unarchive, price/currency bulk updates/rounding, public shareable
     menu/QR/PDF export (later); variant/modifier schema separate decision.
  Update `docs/operations/catalog-import.md` with format/limits/duplicate
  semantics and roadmap links.

## Tests

- Unit parser/validation (`apps/api/test/catalog-csv.test.ts`): quoted
  commas/newlines/escaped quotes, BOM/CRLF, malformed/unclosed quotes, wrong
  headers/columns, row/byte/field limits, price/date/boolean/tags/allergen blank
  semantics, duplicate detection/policy matrix, template content.
- Integration (`catalog-import.integration.test.ts`): preview no writes; commit
  all-or-nothing; invalid row 422 no writes; duplicate skip/append/merge with
  audit; tenant isolation (existing items other tenant not matched/updated);
  limits/rate limit; unauth; audit entries.
- E2E (`catalog-import.spec.ts` or catalog.spec): open panel, paste/upload CSV,
  preview counts/errors, fix and confirm, duplicates policies, malformed/size
  errors, cancel leaves catalog unchanged, success refresh/notice, mobile
  no-overflow; ES/EN copy.
- `pnpm verify` full CI gate; no schema migration for phase 1.

## Out of scope

- Multipart/binary file storage, Excel/Sheets/PDF/photo parsing in phase 1,
  automatic import without preview/confirm, variants/modifiers, POS/inventory/
  calendar/public menu, schema changes (unless later approved).

## Acceptance criteria mapping

- [ ] Phase 1 CSV import end-to-end (API + `/catalog` preview/confirm + tests)
  preserving tenant isolation/validation/allergen semantics/ES-EN copy.
- [ ] API tests malformed CSV/bad rows/duplicates/limits/tenant isolation; E2E
  upload/preview/confirm/error/mobile.
- [ ] Remaining phases/tools documented with order/decision notes and split into
  follow-up issues before implementation.
- [ ] No fake controls/silent partial imports; full CI green.


## Implementation record (2026-12-31)

- Follow-up issues created before shipping phase 1: #303 (Excel `.xlsx`), #304 (Google Sheets), #305 (PDF/photo review queue), #306 (catalog tools roadmap).
- Phase 1 uses `apps/api/src/services/catalog-csv.ts` (+ `catalog-import-limiter.ts`) and `docs/operations/catalog-import.md`; client template helper is `apps/dashboard/lib/catalog-import.ts`.
- Currency fallback resolves from the tenant's latest draft or published config (`business.currency`), falling back to `MXN`.
