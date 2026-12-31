# Catalog CSV import (phase 1)

## Endpoints

- `POST /api/catalog/import/preview` — body `{ csv, duplicatePolicy? }`; parses/validates and returns `{ ok, summary, rows, defaultCurrency }` without writing. `defaultCurrency` is the resolved tenant currency the preview used. Malformed CSV/headers/row limits return `422 { error: "import_invalid", issues }`; CSV over 200,000 bytes returns `413 { error: "import_too_large" }`.
- `POST /api/catalog/import/commit` — body `{ csv, duplicatePolicy: "skip" | "append" | "merge", defaultCurrency }`; locks the tenant row and reloads catalog/config inside the transaction, re-parses/re-validates with fresh state. If `defaultCurrency` no longer matches the current resolved tenant currency, returns 409 `import_preview_stale` and requires a new preview. Any invalid row or zero valid rows returns 422 with zero writes; concurrent commits are serialized per tenant so a duplicate create cannot happen. All valid writes happen in one transaction; each created/updated item gets audit (`catalog.item_created` / `catalog.item_updated` with `source: "csv_import"`) plus `catalog.import_committed` summary `{ created, updated, skipped, policy }`.
- Both routes are tenant-authenticated and limited to 20 preview/commit calls per tenant user per minute (429 with `retry-after`). Request JSON body limit is 512 KB; CSV content limit is 200,000 bytes.

## CSV format

UTF-8 (BOM stripped), RFC 4180 CSV with comma delimiter, header row required and case-insensitive/trimmed exact set **in canonical order**:

`name,category,description,price,currency,available,service_period,dietary_tags,allergens,allergens_reviewed,seasonal_until`

- Max 300 data rows; quoted fields may contain commas, newlines, escaped `""`. NUL bytes, malformed quotes and wrong headers are rejected.
- `dietary_tags` / `allergens`: semicolon-separated values, max 30 tags, max 40 chars each; blank remains `[]` and UI still shows `Desconocido`/`Unknown`; `allergens_reviewed` blank defaults false and is never auto-marked.
- `available` blank defaults true; `true/false` case-insensitive. `price` blank → null, otherwise decimal dot non-negative up to 9,999,999; `currency` blank → effective tenant config `business.currency` (fallback MXN), otherwise 3 uppercase letters.
- `description`, `service_period`, `seasonal_until` blank → null; `seasonal_until` valid `YYYY-MM-DD`.
- Duplicate key is trimmed/lower-cased `(name, category)`.

## Duplicate policies

- `skip` (default): skip duplicate rows (existing tenant items or later within-file duplicates).
- `append`: insert every valid row regardless of duplicates.
- `merge`: update existing tenant item matched by duplicate key with the full mapped row (blank cells clear/reset saved values, including allergens and availability); later within-file occurrences of the same key are classified as file duplicates and skipped. Cross-tenant items are never matched or updated.

## Roadmap follow-ups

Phase 1 is CSV only. The remaining catalog import/tools phases are tracked separately:

- #303 — Excel `.xlsx` import (phase 2)
- #304 — Google Sheets import (phase 3)
- #305 — PDF/photo AI extraction with review queue (phase 4)
- #306 — Catalog tools roadmap (duplicate/reorder, ES/EN coverage, seasonal archive/restore, bulk price, public share menu/QR/PDF, variants decision)
