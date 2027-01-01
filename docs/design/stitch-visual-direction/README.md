# Wasistant visual direction exploration

> Design exploration after the v2 dashboard review: the structure, hierarchy and
> spacing improved, but the teal/green-gray direction was not distinctive
> enough. Explore three visual directions with identical layout/content before
> freezing the final design system and regenerating the full screen batch.

## Directions

| # | Direction | Core palette | Files |
| --- | --- | --- | --- |
| 01 | **Warm Coral** (preferred) | Coral brand accent + accessible burnt-orange actions, warm stone sidebar, white header, warm off-white workspace, warm charcoal text | [`DESIGN-01-warm-coral.md`](./DESIGN-01-warm-coral.md) |
| 02 | **Terracotta Hospitality** | Deep burnt orange, cream/ivory surfaces, rich charcoal, pronounced warm character | [`DESIGN-02-terracotta-hospitality.md`](./DESIGN-02-terracotta-hospitality.md) |
| 03 | **Charcoal & Coral** | Dark charcoal sidebar, white workspace/header, coral accents + burnt-orange actions | [`DESIGN-03-charcoal-coral.md`](./DESIGN-03-charcoal-coral.md) |

All directions keep **Plus Jakarta Sans**, the **ACME-UI compact radius scale**,
the same information architecture/components/mock dataset, and separate brand
action semantics from operational status colors (success green, warning amber,
critical red, information blue, human indigo). Bright coral is used for
accents/selection/focus; primary buttons use the darker burnt-orange/terracotta
action tokens that pass WCAG AA with white text.

## Exploration scope

Each direction is generated in its own isolated Stitch Canvas project (project
level `DESIGN.md` controls the theme):

- `Wasistant Direction 01 — Warm Coral — 2027-01-01`
- `Wasistant Direction 02 — Terracotta Hospitality — 2027-01-01`
- `Wasistant Direction 03 — Charcoal & Coral — 2027-01-01`

Each project is bootstrapped with its direction's `DESIGN.md` and
`tailwind.config.js`, then generates two screens from [`PROMPTS.md`](./PROMPTS.md):

1. **PROMPT 1 — Design System Board**
2. **PROMPT 2 — Inicio Warm Hospitality Composition**

Project IDs are stored locally in `.env` as:

- `STITCH_DIRECTION_01_PROJECT_ID`
- `STITCH_DIRECTION_02_PROJECT_ID`
- `STITCH_DIRECTION_03_PROJECT_ID`

The landing project and the v2 dashboard project stay untouched.

## Workflow

`.github/workflows/stitch-designs.yml` supports:

- `mode`: `generate`, `inspect`, `edit`
- `prompt_set`: `visual-direction`
- `direction`: `01`, `02`, or `03`
- `project_mode`: `new-canvas` (create + seed project) or `existing`
- `prompts`: blank defaults to `1-2`
- `device_type`: `DESKTOP` only

For each direction:

1. Dispatch `mode=generate`, `prompt_set=visual-direction`, `direction=<id>`,
   `project_mode=new-canvas`, `prompts=1-2`, `device_type=DESKTOP`.
2. The runner creates the new Canvas project, seeds its `DESIGN.md` and
   `tailwind.config.js`, records the project ID before generation, then renders
   both screens with the direction-specific Tailwind tokens.
3. Download artifact, review screenshots, save IDs to local `.env`, and record
   the comparison in [`GENERATED.md`](./GENERATED.md) / issue #312.
4. Select the direction, freeze the foundations, then continue in the chosen
   project for the full batch.

Token changes remain ACME-UI-compatible: final production values must enter
through `packages/ui/src/theme.css` and pass token-parity/contrast checks; no
page-local colors or arbitrary radius classes.
