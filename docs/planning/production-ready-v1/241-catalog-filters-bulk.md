# Plan — #241 catalog filters and safe bulk availability

## Context and evidence

- `catalog-screen.tsx` loads `GET /catalog` (max 500, tenant-scoped) with
  create/edit/delete forms, price cents formatting `formatPrice`, allergens
  semantics (empty list shown `Desconocido`/`Unknown`, `allergensReviewed`),
  servicePeriod options, AC solution ACL tokens/tests.
- API `GET/POST/PATCH/DELETE /catalog` has tenant filters and audit via
  `writeAudit`; no filter/bulk endpoint; `catalog_items` schema already has
  `available` boolean; no migration needed for filters/bulk.

## Scope

### Filters (client-side over loaded items)

- Add pure helper `lib/catalog-filters.ts` (+ tests):
  - state `{ query, category: "all" | string, availability: "all" | "available"
    | "unavailable" }`;
  - query normalized lowercase/accent-fold matches `name`, `category`,
    `description`, `dietaryTags` (existing displayed fields); immutable filter,
    `isFilterActive`.
- `catalog-screen.tsx`:
  - Toolbar above cards with accessible Label+Input search, category SelectField
    (“Todas las categorías” + unique sorted categories from items), availability
    SelectField (“Todos/Disponibles/No disponibles”), reset button when active,
    result count. Existing empty state when `items=[]`; new filtered-empty state
    with reset when filters yield zero; keep load/error/refresh states.
  - Form editing/delete state unaffected by filters; changing filters doesn’t
    clear open edit form or pending delete confirmation? Define: keep form state;
    card selection state for bulk clears or reconciles with filter? (see bulk).
  - Preserve existing item display (price format, allergens unknown/reviewed,
    seasonal, service period, badges, actions) and existing E2E selectors.

### Bulk availability (safe API + UI)

- API `PATCH /api/catalog/bulk-availability` (route in `api.ts`, auth tenant):
  - body zod `{ ids: uuid[] unique min1 max100, available: boolean }`; invalid
    422; no cross-tenant IDs leak.
  - transaction: update `catalog_items` set `available`, `updated_at=now()`
    where tenantId=tenant and id in ids returning ids; if returned count !==
    unique requested count, throw/rollback → 404/422 (no partial write; no
    information about other tenant); audit per item action
    `catalog.item_availability_updated` entityType `catalog_item` entityId item
    id details `{ available, source: "bulk" }` (or reuse updated action with
    `fields:["available"]` + `bulk:true`); return updated items/serialized or
    `{ ok:true, updatedIds }`.
  - Tests integration: update multiple owned items + audit, tenant isolation
    (other tenant ids fail atomically and no mutation), validation empty/duplicate
    /too many/bad uuid, unauth.
- UI:
  - Checkbox on each card (`aria-label` includes item name, e.g. “Seleccionar
    {name}”); selection set state; selection toolbar with “N seleccionados”,
    “Seleccionar visibles”/“Limpiar selección”, buttons “Marcar disponibles” /
    “Marcar no disponibles” disabled when no selection/pending or when all
    selected already target state maybe still allow; accessible confirm
    `AlertDialog` showing action + count/names sample; cancel leaves selection;
    confirm awaits API (no optimistic mutation), pending disables form/actions;
    on success update items from response / refresh and clear selection + notice;
    on error keep selection and show Alert with retry? error message; no partial
    UI update.
  - Selection reconciles when items reload: drop IDs no longer present; filter
    changes keep selection but only visible cards show checked; toolbar count
    includes hidden selected items and clear button; confirm works on selection;
    test defined behavior. (Alternative clear on filter change; plan choose keep
    selection + explicit count; document.)
  - Keep edit/delete/create flows and existing allergens/price semantics; no
    schema migration.

## Tests

- Unit catalog-filters helper; API integration above; E2E catalog.spec filters
  search/category/availability/reset/empty + mobile; bulk selection confirm/
  cancel/success/error/tenant-safe states; existing catalog CRUD/allergens tests
  remain green; ES/EN parity; full CI gate.

## Out of scope

- CSV/import (#273), variants/modifiers, POS/calendar, server-side pagination
  beyond existing 500 limit, new schema fields, public menu.

## Acceptance criteria mapping

- [ ] Accessible search/category/availability filters with empty states/mobile.
- [ ] Bulk action confirmed, audited, tenant-scoped, tested, no partial/optimistic
  without error handling.
- [ ] Tests/E2E/i18n parity; CI green.
