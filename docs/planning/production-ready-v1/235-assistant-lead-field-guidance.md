# Plan — #235 pack-aware lead-field guidance in Assistant

## Context and evidence

- `assistant-config.tsx` → `reservas` tab renders plain checkboxes for
  `LEAD_FIELD_OPTIONS` (`name`, `service`, `date`, `time`, `partySize`) with only
  `leadField.*` labels; tab title uses pack `vocabulary.leads` only for
  non-generic/non-restaurant packs. `pack.defaultLeadFields` exists in
  `packages/config/src/verticals.ts`; config contract `lead.requiredFields` is
  validated/published unchanged.
- Existing E2E checks labels (`Nombre`, `Servicio`, `Fecha`, `Hora`, `Personas`)
  and agency pack tab label `Prospectos`; copy/guidance is minimal.

## Scope

- Add a dashboard-local guidance helper (e.g. `lib/lead-field-guidance.ts`)
  mapping `(verticalId, locale, field, t)` to:
  - accessible label: keep existing labels for generic/agency/restaurant-compatible
    fields; make `service` pack-aware using existing pack vocabulary:
    generic/agency/restaurant → existing `leadField.service` (“Servicio”),
    vacationRental → `pack.vocabulary.catalogItem[locale]` (“Propiedad”),
    tours → `pack.vocabulary.catalogItem[locale]` (“Tour”); keep other field
    labels `Nombre`/`Fecha`/`Hora`/`Personas` (pack-aware descriptions explain
    stay/tour/request semantics; no new pack schema fields);
  - description/example (pack-aware, concise) for each field: what it means,
    example, and impact when required/missing (e.g. name contact, service/catalog
    item or property/tour, date/time desired, partySize guest count);
    descriptions use pack vocabulary (`lead`, `leads`, `catalogItem`, etc.);
  - recommended flag from `pack.defaultLeadFields` and a pack summary line
    (`Recomendado por el paquete: …`).
- Redesign `reservas` tab in `assistant-config.tsx` as responsive accessible
  cards/list: each option has checkbox + `Label htmlFor` + Badge “Recomendado”
  when in pack defaults + description/example linked via `aria-describedby`;
  preserve checkbox ids (`assistant-lead-field-*`), checked state,
  `toggleLeadField`, validation error (`lead.requiredFields`), save/publish and
  unsaved guards. Clarify copy: assistant asks for marked fields; unmarked fields
  are not required; no automatic extraction/availability claims.
- Add pack-aware HelpTip text / moreHref `/help#assistant` (or #242 anchor) and
  i18n ES/EN keys for descriptions, examples, recommended/package summary, impact
  note; update existing keys only where needed.
- Tests:
  - Unit `lead-field-guidance.test.ts`: labels/descriptions/recommended for all
    five packs ES/EN; no missing keys; service label variance.
  - E2E `assistant.spec.ts`: generic + agency existing labels/checkbox behavior
    preserved (update label selectors where pack-aware changes); add
    vacationRental/tours cases showing `Propiedad`/`Tour` label, description,
    recommended badge, pack summary; toggling still saves draft/publishes via
    existing contract; ES/EN and mobile no overflow; accessibility describedby.
  - Full CI gate.

## Out of scope

- New lead fields, pack schema additions, extraction logic, API/schema changes,
  new vertical packs.

## Risks / dependencies

- Existing E2E exact labels for generic/agency must keep passing; update tests
  only for intentional pack-aware labels.
- Keep helper pure and reuse in #242 Help copy if needed.

## Acceptance criteria mapping

- [ ] Each lead field shows clear label/description/impact and pack-aware wording.
- [ ] Required-field validation/save/publish unchanged; tests cover pack variants
  and ES/EN.
- [ ] Full CI gate green.
