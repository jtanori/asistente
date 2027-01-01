# Merged Warm Coral candidate — Stitch validation batch

> Design phase only. Validate the merged visual candidate from the second
> design review on **Inicio** and **Bandeja** before freezing tokens/components
> or implementing anything in Next.js/Tailwind/ACME-UI.

## What is merged

- **Unified brand ramp:** one coral/terracotta hue (`brand.solid`, hover,
  pressed, soft fill, soft border, focus ring) for primary actions + active
  indicators + selection. No separate brick-red CTA vs bright-coral active hue.
- **Strict 3-surface system:** Warm Sand rail (`#E9DED3`) or Soft Charcoal rail
  (`#292522` alt), warm paper canvas (`#F7F5F2`), crisp white elevated surfaces
  with hairline borders, subtle inset panel (`#F2EDE7`). Badge taxonomy capped
  at 3 variants; attention rows use one accent, not both stripe and flooded
  background.
- **Independent semantic statuses:** success/warning/danger/info (plus human
  ownership where needed) are fully separate from brand coral.
- **Balanced Inicio:** flat grouped operational summary without nested bordered
  boxes; 12-column layout aligned with the assistant health panel so no
  L-shaped void remains.
- **Bandeja stress test:** Warm Sand vs Soft Charcoal rail comparison under
  high-density three-column content.
- **ACME compatibility:** keep Plus Jakarta Sans + compact ACME radius scale;
  final production tokens must map into `packages/ui/src/theme.css` and pass
  parity/contrast gates. No page-local colors.

## Files

- [`DESIGN.md`](./DESIGN.md) — merged candidate token map, shell/rail rules,
  surfaces, brand ramp, semantic statuses, component/status families, mock data,
  accessibility guardrails. Seeded into the new project as `DESIGN.md`.
- [`tailwind.config.js`](./tailwind.config.js) — matching semantic token config
  seeded into the project and injected when rendering screenshots.
- [`PROMPTS.md`](./PROMPTS.md) — prompts 1–3:
  1. Inicio (Warm Sand rail, balanced grid)
  2. Bandeja (Warm Sand rail, density stress test)
  3. Bandeja (Soft Charcoal rail alternative for side-by-side comparison)
- [`GENERATED.md`](./GENERATED.md) — created after generation with project ID,
  screen IDs, source paths, prompt hashes, screenshots and review notes.

## Project / workflow

- New Canvas project: `Wasistant — Merged Warm Coral Candidate — 2027-01-01`
- Project ID stored locally in `.env` as
  `STITCH_MERGED_WARM_CORAL_PROJECT_ID` and recorded in `GENERATED.md`.
- Workflow prompt set: `warm-coral-merged`, `project_mode=new-canvas`,
  `device_type=DESKTOP`, `prompts=1-3`.
- Existing landing, v2, and three direction exploration projects stay untouched.

## Contrast fixes carried into the token map

- Muted text darkened from `#7A7067` to `#6B6158` to pass AA on canvas, inset,
  hover and Warm Sand (≥4.5:1).
- Brand solid `#C84B2C` with white text passes 4.67:1; brand-colored normal text
  on Brand Soft Fill is avoided (4.07:1) — use primary text or brand-pressed.
- Success/Warning solids are not used as white-text backgrounds (4.33:1 /
  3.14:1); use semantic text colors on soft fills (6.37:1 / 5.67:1) or solids
  only as dots/indicators.
