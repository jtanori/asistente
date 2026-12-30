# #169 — Menu/catalog model, API, UI and onboarding step

## Plan
- **Database/model**: add `catalog_items` table + migration `0008_catalog_items.sql` with tenant FK cascade, name, description, category, `price_cents` nullable integer (non-negative validated in API), currency (3-letter), available boolean, service_period text nullable, dietary_tags/allergens JSONB string arrays, allergens_reviewed boolean, seasonal_until date text nullable, created_at/updated_at, tenant/category index. Export table from `@ab/database`.
- **API (`/api/catalog`)**:
  - Zod validation: name/category required trimmed; description/service/notes bounded; price finite >=0 (converted to/from cents); currency 3 uppercase; tags/allergens trimmed unique bounded arrays; seasonalUntil valid calendar date; booleans; PATCH requires at least one field; invalid UUID/unknown tenant id 404.
  - Tenant-scoped `GET /catalog`, `GET /catalog/:id`, `POST /catalog`, `PATCH /catalog/:id`, `DELETE /catalog/:id`; writes in transactions with audit entries `catalog.item_created`, `catalog.item_updated`, `catalog.item_deleted`; existing auth/tenant hooks apply.
  - Empty allergens returns `[]`; client labels empty list as Unknown/Desconocido (never "allergen-free"); existing locked allergy safety rule already escalates allergy questions server-side.
- **Dashboard `/catalog`** (`(acme)/(app)/catalog`):
  - Shared `PageLayout`/`PageCard` page; load settings for active pack vocabulary/currency + catalog list; loading/error/retry/empty states; pack-aware title/item nouns (Menú/Platillo, Propiedades/Propiedad, Tours/Tour, Servicios/Servicio, Catálogo/Artículo).
  - List cards with name, category, formatted price/currency, service period, availability, dietary tags, allergens (empty => "Desconocido"/"Unknown"), allergen review state, seasonal review date, edit/delete (inline confirm) and refresh.
  - Create/edit form for all fields with accessible labels, numeric price, tags/allergens comma inputs, review checkbox/date, validation/API error handling, notice, cancel, unsaved-change guard; client minimal checks mirror API, server authoritative.
- **Shell/onboarding**:
  - Enable `/catalog` sidebar link (active state/header label, accessible collapsed label) and update generic nav label to Catálogo/Catalog for cross-vertical honesty; mobile bottom nav remains 5 items and catalog is reachable via drawer.
  - Allow authenticated `/catalog` while onboarding is locked (like `/settings` and `/help`) so the onboarding optional step link is not a dead end; unauthenticated still redirects to login.
  - Onboarding step 3 replaces disabled “coming soon” block with optional/skip copy (pack-aware catalog/item vocabulary) + link to `/catalog`; update step detail copy and vertical modules note (catalog now available, only real-time availability remains unavailable).
- **Tests**:
  - API integration: CRUD/validation/tenant isolation/audit logs/empty allergen array/cross-tenant 404.
  - Dashboard unit/E2E: `catalog.spec.ts` covers loading/empty/error retry, create/edit/delete, empty allergens labeled Desconocido and never “Sin alérgenos”, validation error, pack-aware labels, mobile overflow; existing shell/onboarding specs updated for enabled navigation/catalog step.
  - i18n ES/EN and CI full gate.

## Acceptance mapping
- Catalog model/API tenant isolation/audit/retention expectations -> schema/API/audit tests.
- Categories, dishes, descriptions, prices, availability, service period, dietary tags, allergen list/review, seasonal review date -> fields/API/UI.
- `/catalog` list/editor/empty/loading/error with ACME components; onboarding step 3 optional/skip -> page + onboarding update.
- Empty allergen list labeled Desconocido never Sin alérgenos; allergy answers escalate -> UI helper/tests + existing locked safety.
- Shell nav entry enabled (no longer Próximamente); CI/i18n -> shell/onboarding/E2E updates.

## Out of scope
- PDF/photo menu import/AI drafting, POS/calendar integrations, public menu page, media/image uploads, variants/modifiers/portion pricing, soft-delete/archival versioning.

## Implementation
- Added `catalog_items` schema/migration 0008 with tenant FK cascade, price_cents, currency, availability, service period, dietary tags/allergens JSONB, allergen review state, seasonal review date and tenant/category index; exported `catalogItems`.
- Added tenant-scoped `/api/catalog` CRUD (`GET`, `GET /:id`, `POST`, `PATCH`, `DELETE`) with zod validation, price cents conversion, empty patch rejection, transaction audit entries (`catalog.item_created/updated/deleted`) and tenant isolation.
- Added API integration test covering create/list/get/update/delete, audit trail, validation errors, empty allergens array, cross-tenant 404s and auth.
- Added `/catalog` page + `CatalogScreen` using PageLayout/PageCard with pack-aware catalog/item labels, loading/error retry/empty states, create/edit/delete inline confirm, price/currency/service period/dietary/allergen/review/seasonal fields, API issue display and mobile-safe layout. Empty allergens label is Desconocido/Unknown; no “Sin alérgenos” copy exists.
- Enabled `/catalog` sidebar link (active state/header label, mobile drawer reachable; bottom nav unchanged) with generic nav label Catálogo/Catalog; allowed authenticated `/catalog` during locked onboarding.
- Onboarding step 3 now offers optional/skip copy and pack-aware link to `/catalog`; updated onboarding detail/module-note copy (real-time availability remains unavailable).
- Added `catalog.spec.ts` E2E (error retry, empty/create/edit/delete, allergen unknown, validation/API errors, mobile overflow) and updated shell/inbox/assistant/onboarding/middleware tests.

## Verification
- Local: dashboard/API/database typecheck; dashboard unit tests (10 files / 59 tests); i18n check (996 keys); ESLint changed files; `git diff --check`. API integration suite runs in CI.
- CI: full gate pending PR creation.
