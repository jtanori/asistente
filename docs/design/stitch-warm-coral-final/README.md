# Warm Coral Hospitality (Frozen) — final Stitch design batch

> Design freeze for #312. Warm Sand is the default Casa Pelícano system; Soft
> Charcoal is retained only as a documented future optional High-Contrast / Ops
> Mode toggle. Still design phase — no production next.js/ACME implementation
> until explicit approval of this batch.

## Frozen decisions

- **Rail:** Warm Sand `#E9DED3` default; Soft Charcoal `#292522` future optional
  mode only, not default.
- **Unified brand ramp:** `#C84B2C` action/active, `#B13E22` hover, `#96331B`
  pressed, `#FDECE7` soft fill, `#F6C7BA` soft border, `#E06344` focus ring.
- **Three surfaces:** Warm Sand rail, warm paper canvas `#F7F5F2`, crisp white
  elevated surfaces with hairline borders, subtle inset `#F2EDE7`, hover
  `#EFE9E2`.
- **Status semantics:** success `#1F8A5B`/text `#166542`/soft `#EAF6F0`, warning
  `#C98216`/text `#8A5600`/soft `#FDF5E3`, danger `#C92A2A`/text `#961C1C`/soft
  `#FDECEC`, info `#2B6CB0`/text `#1E4E8C`/soft `#EBF3FB`; human indigo
  `#4338CA`/text `#3730A3`/soft `#EEF2FF`; muted text `#6B6158` (AA-corrected).
- **Bandeja final polish:**
  1. filter chips fit all four labels `Todas`, `Asistente`, `Atención`,
     `Conmigo` without clipping (compact padding/gap or clean scroll);
  2. severe allergy row uses 3 px Danger left stripe + compact `Alergia grave`
     Danger badge, paired with compact Warning `Espera atención` on a calm row;
  3. assistant-ownership dot uses Info blue/slate `#2B6CB0` (not coral or
     success green); header `Asistente activo` stays Success green.
- Plus Jakarta Sans and ACME compact radius scale unchanged. Final production
  tokens must map through `packages/ui/src/theme.css` + parity/contrast gates.

## Files

- [`DESIGN.md`](./DESIGN.md) — frozen token map, shell, surfaces, statuses,
  component rules, mock dataset and accessibility guardrails.
- [`tailwind.config.js`](./tailwind.config.js) — matching seeded token config
  (includes `nav-charcoal*` aliases for future Soft Charcoal mode).
- [`PROMPTS.md`](./PROMPTS.md) — 12-screen final batch:
  1. `00A` Design System Foundations
  2. `00B` Shared Shell & Interaction Patterns
  3. `01` Inicio
  4. `02` Bandeja
  5. `03` Clientes
  6. `04` Catálogo · Cuadrícula
  7. `04b` Catálogo · Lista
  8. `05` Conocimiento · Preguntas
  9. `06` Asistente · Personalidad
  10. `07` Ayuda · Centro de ayuda
  11. `07b` Ayuda · Artículo
  12. `08` Ajustes · Sistema
- [`GENERATED.md`](./GENERATED.md) — project/screen IDs, prompt hashes,
  screenshots, workflow run and review notes.

## Project / workflow

- New Canvas project: `Wasistant — Warm Coral Hospitality (Frozen) — 2027-01-01`
- Project ID stored locally in `.env` as
  `STITCH_WARM_CORAL_FINAL_PROJECT_ID` and recorded in `GENERATED.md`.
- Workflow prompt set: `warm-coral-final`, `project_mode=new-canvas`,
  `device_type=DESKTOP`, `prompts=1-12`.
- Existing landing, v2, direction exploration and merged candidate projects
  remain untouched.
