# Warm Coral Hospitality (Frozen) — final Stitch design batch

> Design freeze for #312. Warm Sand is the default Casa Pelícano system; Soft
> Charcoal is retained only as a documented future optional High-Contrast / Ops
> Mode toggle. Maintainer approved moving forward after the full desktop batch
> was generated; implementation is tracked separately from this design-only PR.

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
- [`PROMPTS.md`](./PROMPTS.md) — 61 desktop prompts:
  - 1–12: main batch (`00A`, `00B`, Inicio, Bandeja, Clientes, Catálogo grid/list,
    Conocimiento Preguntas, Asistente Personalidad, Ayuda center/article,
    Ajustes Sistema);
  - 13–20: Conocimiento secondary views/states (Traducciones ES/EN, Por enseñar
    + dialogs, Información y políticas, Nueva pregunta, conflicto, archivadas);
  - 21–24: Asistente secondary views (Reservas, Atención humana, Si no sabe,
    Probar borrador v4);
  - 25–33: Ajustes Contenido legal + approval dialog, Sistema Avisos/Integraciones/
    Estado del servicio/Cuenta/Avanzado, pack-change dialog, publish review;
  - 34–42: Bandeja/Clientes/Catálogo/Inicio states + Ayuda search results;
  - 43: Ayuda search no-results state;
  - 44–61: remaining published help guide article layouts (18 guides).
- [`GENERATED.md`](./GENERATED.md) — project/screen IDs, prompt hashes,
  screenshots, workflow run and review notes.

## Project / workflow

- New Canvas project: `Wasistant — Warm Coral Hospitality (Frozen) — 2027-01-01`
- Project ID stored locally in `.env` as
  `STITCH_WARM_CORAL_FINAL_PROJECT_ID` and recorded in `GENERATED.md`.
- Workflow prompt set: `warm-coral-final`, `project_mode=new-canvas`,
  `device_type=DESKTOP`, `prompts=1-12`.
- Existing landing, v2, direction exploration and merged candidate projects
  remain untouched in Stitch as history; only this final frozen design folder is
  kept in the repository. Early iteration folders were removed from the branch
  in git history to avoid confusion about the canonical system.
