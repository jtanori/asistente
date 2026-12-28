# #167 — Vertical/restaurant pack and structured hours/policies

## Scope lock

Shared config contract + vertical registry in `@ab/config`; existing `/settings` Negocio fields; onboarding steps 1 (business type/address/currency) and 2 (service-block hours/reservation policy); dashboard model/validation/labels; documentation and tests. No catalog (#169), no paired knowledge/policies editor (#168), no AI behavior changes (#171).

## Design

- Add `@ab/config` vertical pack registry (`generic` + `restaurant` 1.0.0) with immutable pack metadata, vocabulary, facts/defaults and sample values. Tenant stores copied `business.verticalId` + `business.packVersion`; pack upgrades only update metadata/defaults where the tenant field is still absent, never overwrite edited fields.
- Extend `TenantConfig` schema (passthrough for unknown keys):
  - `business`: `verticalId` (default `generic`), `packVersion` (default `1.0.0`), optional `address`, `mapsUrl`, `currency`.
  - `hours`: optional service blocks (`key`, `enabled`, `days[mon..sun]`, `open`/`close` HH:MM), `lastSeatingMinutesBeforeClose` (0–240), `holidayClosures` (`YYYY-MM-DD` list).
  - `policies`: optional structured reservation policy (`recommended|required|walk_in_only`) and policy text fields for cancellation, late arrival, pets, children, dress code, takeout/delivery, parking, accessibility, payment methods, seating areas.
- Draft validation: schema + `defaultLanguage ∈ languages`, valid URLs/times/dates/currency; publish validation adds restaurant requirements (address + reservation policy + at least one enabled hours block with a day) while legacy/generic configs stay publishable unchanged.
- Existing configs migrate lazily via defaults in API/dashboard normalization; no DB migration needed because configs are JSONB. Advanced JSON retains unknown keys end-to-end.
- UI: Settings > Negocio adds business type select, address, map link, currency. Onboarding step 1 replaces the disabled vertical block with the pack selector + address/currency; step 2 replaces the disabled hours block with pack-derived service blocks, last-seating, holiday closures and reservation policy. Knowledge structured-policy editor remains #168.

## Adversarial review

- Existing tenants: unknown fields preserved; new fields optional/defaulted; existing publish rules untouched for generic; no destructive DB migration.
- Pack upgrade: registry version mismatch never mutates tenant business fields; helper only fills absent values.
- Validation: server remains authoritative; draft saves incomplete restaurant configs; publish blocks missing required restaurant facts; client mirror matches.
- Ownership: hours/policies stored once in TenantConfig; Settings only shows business facts; Knowledge editor later consumes same schema; no duplicate editors.
- Edge cases: empty strings omitted by `buildPayload`; invalid map URL/time/date/currency rejected with paths; overnight hours allowed; currency select uses pack options; no fake business data seeded into existing tenants.
- Tests: config package unit tests (defaults, migration, validation, pack copy), API draft/publish validation tests, dashboard model/unit + E2E settings/onboarding updates.
