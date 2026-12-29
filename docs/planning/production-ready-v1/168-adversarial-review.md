# #168 — Paired ES/EN knowledge translations and structured information/policies

## Scope lock

Pair identity/API migration for `knowledge_items`; Knowledge UI ES/EN pair editor + missing-translation states; enable the `Información y políticas` tab using the structured `TenantConfig.hours/policies` contract from #167; onboarding step 4 paired/policy review; tests/docs. Existing single-locale FAQ CRUD, gaps, draft, publish, archive, conflict and prefill flows stay intact.

## Design

- Add nullable `knowledge_items.pair_id uuid`, backfill `pair_id = id` idempotently in migration `0006`, enforce not null and index `(tenant_id, pair_id)`. New rows generate a pair id; `POST /api/knowledge` accepts optional `pairId` for the other locale of an existing tenant pair (rejects cross-tenant/missing/duplicate-locale pair targets). `pairId` is serialized by all knowledge APIs. Existing single-locale rows become one-locale pairs with a missing-translation state.
- Pair derivation in UI: group rows by `pairId`, derive `published|draft|missing|archived` per locale and overall missing-translation/draft badges. Keep the existing single-locale FAQ editor for backward compatibility and add a dedicated ES/EN side-by-side pair editor section that creates/updates both locale rows via existing audited knowledge endpoints with conflict handling and save-draft/publish semantics (publishing remains an explicit per-row action).
- Structured `Información y políticas`: enable the Knowledge tab for the signed-in tenant, backed by the shared `@ab/config` `business`, `hours` and `policies` contract from #167 through the existing tenant config draft/publish API (single owner UI in Knowledge; Settings keeps business facts only). Expose hours blocks, last seating, holiday closures, reservation and policy fields with validation; no duplicate Settings editor.
- Onboarding step 4: show pair translation coverage (missing ES/EN badges) and structured hours/policy readiness from the config draft; remove the old “next version” placeholders.
- Unknown keys preserved; audit entries remain via existing create/update routes; no AI behavior changes.

## Adversarial review

- Migration idempotency/tenant isolation: backfill only null pair_id; unique pair-locale check scoped by tenant; cross-tenant pairId rejected. Pass.
- Compatibility: existing tests/API payloads without pairId still work; single-locale rows remain valid; legacy conflict/draft flows untouched. Pass.
- Ownership: hours/policies edited only in Knowledge UI (onboarding review is read/setup); Settings Negocio remains business facts only. Pass.
- Security/audit: all pair writes use existing authenticated, audited endpoints; no new public surface; PII unchanged. Pass.
- UX/testing: missing-translation and draft/published states derived from real rows; tests cover migration, pair create/edit, duplicate/cross-tenant rejection, structured policy save, onboarding states. Pass.

Disposition: no blocking findings; proceed.

## Review log
- Reviewed scope, migration safety, compatibility, ownership, and tests above; proceed with implementation.
