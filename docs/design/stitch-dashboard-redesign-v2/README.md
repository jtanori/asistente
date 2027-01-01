# Dashboard redesign v2 — Stitch design brief

> Design iteration for #312 after the full 8-screen UX/UI audit. This is the
> implementation-ready visual direction for the dashboard redesign; it is not
> permission to change application code until the new batch is approved.

## Scope

- **New Stitch Canvas project:** `Wasistant Dashboard Redesign v2 — 2027-01-01`.
  The existing landing project (`Wasistant Landing Page`, `983153852062861877`)
  and its landing screens plus v1 dashboard screens stay untouched as history.
- Desktop-first Web at **1440 px only** for this batch. Mobile remains a later
  same-project feasibility/approval pass.
- Seed `DESIGN.md` into the new project as its `DESIGN_SYSTEM` node, then
  generate two foundation boards and the redesigned main screens sequentially,
  one prompt per screen.
- Use the synthetic **Casa Pelícano** tenant, **Carlos Mendoza** operator, and
  the shared mock dataset in [`DESIGN.md`](./DESIGN.md). No real PII, secrets,
  or fake controls/features.
- Keep the approved navigation/layout contracts: left-aligned sidebar parent
  labels with icon + title + chevron, submenu-only navigation for
  Conocimiento/Asistente/Ajustes, headings matching the active submenu item,
  full-height Inbox/Clientes without `PageLayout` header/exterior padding, and
  independent column scroll.

## Batch 1 screen inventory (12 screens)

- **Foundations (generate first):**
  1. `00A — Design System Foundations`
  2. `00B — Shared Shell & Interaction Patterns`
- **Main sidebar screens:**
  3. `01 — Inicio`
  4. `02 — Bandeja`
  5. `03 — Clientes`
  6. `04 — Catálogo · Cuadrícula`
  7. `04b — Catálogo · Lista` (approved list view)
  8. `05 — Conocimiento · Preguntas`
  9. `06 — Asistente · Personalidad`
  10. `07 — Ayuda · Centro de ayuda`
  11. `07b — Ayuda · Artículo` (approved article layout)
  12. `08 — Ajustes · Sistema`

## Approved direction decisions

- Retain **Plus Jakarta Sans** for now.
- Keep the light warm-neutral + teal identity with stronger tonal separation and
  semantic differentiation from the audit.
- Keep the **ACME-UI compact radius scale** (no 10 px card/16 px dialog/pill
  badge drift) and keep all token changes in the shared ACME-compatible theme
  layer (`packages/ui/src/theme.css` + parity/check-theme gates), not in page CSS.
- Keep **Catalog list view** as an approved real view in the catalog screen.
- Include **Help article layout** in this batch.
- Secondary submenu views, empty/loading/error/dialog states, and mobile are
  later phases after this batch is reviewed.

## Files

- [`DESIGN.md`](./DESIGN.md) — v2 design system, shell, surfaces, typography,
  spacing, status families, component patterns, mock data, and accessibility
  rules. Seeded into the new Stitch project as `DESIGN.md`.
- [`PROMPTS.md`](./PROMPTS.md) — prompts 1–12, one screen per prompt, in order.
  `PROMPTS.md` is the generation source for `dashboard-redesign-v2`.
- [`GENERATED.md`](./GENERATED.md) — created after generation with project ID,
  screen IDs, canvas paths, prompt hashes, screenshots, and review notes.

## Running the workflow

The manual `.github/workflows/stitch-designs.yml` workflow supports:

- `mode`: `generate`, `inspect`, or `edit` (V2 targeted edit).
- `prompt_set`: `legacy`, `dashboard-redesign`, or `dashboard-redesign-v2`.
- `project_mode`: `auto`, `existing`, or `new-canvas`; for
  `dashboard-redesign-v2`, use `new-canvas` to create and seed a new Canvas
  project, or `existing` with a project ID to continue the v2 project.
- `prompts`: blank uses the set default (`1-12` for v2).
- `device_type`: blank/`DESKTOP`; v2 supports `DESKTOP` only.

For the first v2 batch:

1. Dispatch `mode=generate`, `prompt_set=dashboard-redesign-v2`,
   `project_mode=new-canvas`, `prompts=1-12`, `device_type=DESKTOP`.
2. The runner creates the new Canvas project via V2 `project_create`, seeds
   `DESIGN.md` via `file_save` + `canvas_add`, records the new project ID before
   generation, then generates each prompt with `contextPaths: ["DESIGN.md"]`.
3. Download the artifact, review screenshots/HTML, use `mode=edit` for targeted
   V2 fixes, then record final IDs/screenshots/hashes in `GENERATED.md` and #312.

The runner never creates, seeds, or modifies the landing project for this
prompt set. API keys and signed download URLs are never written to manifests.
