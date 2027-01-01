# Generated Stitch merged Warm Coral validation batch

> Design exploration for #312 from the second visual review. **Status: generated, awaiting rail/shell validation and token freeze; no implementation started.**

- **Stitch project:** Wasistant — Merged Warm Coral Candidate — 2027-01-01 (`16359475788683169626`) — new Canvas project; landing, v2, and direction exploration projects remain untouched.
- **Project link:** https://stitch.withgoogle.com/projects/16359475788683169626
- **Local env key:** `STITCH_MERGED_WARM_CORAL_PROJECT_ID` (stored in gitignored `.env`).
- **Prompt source:** [`PROMPTS.md`](./PROMPTS.md) with [`DESIGN.md`](./DESIGN.md) + [`tailwind.config.js`](./tailwind.config.js), both seeded into the Canvas project.
- **Workflow run:** `53213332880` (`project_mode=new-canvas`, `prompt_set=warm-coral-merged`, `prompts=1-3`, `device_type=DESKTOP`).

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 1 | 01 Inicio — Warm Sand rail | `node_3219711627506535958` | `screens/inicio/Inicio.html` | `ac2ae31abdceec08ef23bfb2c9734cdd263c3ffc3b1492b13d27dfb4b998b54c` | [01-inicio-warm-sand.png](./screenshots/01-inicio-warm-sand.png) |
| 2 | 02 Bandeja — Warm Sand rail | `node_5965966509315173558` | `screens/bandeja/Bandeja.html` | `9608d41fb879f0bec943cfdbece3323b2b584918b150b8ca9dcd0af99da21704` | [02-bandeja-warm-sand.png](./screenshots/02-bandeja-warm-sand.png) |
| 3 | 02b Bandeja — Soft Charcoal rail alt | `node_10905535922345601308` | `screens/bandeja-charcoal/BandejaCharcoal.html` | `205f7f6e7baf31602d85f7712b64d7dc7eed1240c0fa7f885b29e6a1570980c5` | [03-bandeja-soft-charcoal.png](./screenshots/03-bandeja-soft-charcoal.png) |

## What was validated

- **Unified brand ramp:** `#C84B2C` solid for primary actions/active indicator, `#B13E22` hover, `#96331B` pressed, `#FDECE7` soft fill, focus `#E06344`; no competing brick-red CTA vs bright-coral active hue.
- **Warm Sand Bandeja:** warm sand rail `#E9DED3`, white conversation surface, subtle inset context rail, Brand Soft Fill selected conversation row + assistant bubbles, white bordered customer bubbles, one Warning accent on the Sophia attention row, structured captured-request block, read-only composer anchored at bottom, full-height 1440×1000.
- **Soft Charcoal Bandeja:** same content/layout/state with Soft Charcoal rail `#292522`, adjusted sidebar text/icons (`#FFFFFF`/`#C7BEB5`), active charcoal selected surface + `#C84B2C` indicator, dark dividers; white header and workspace unchanged. Screenshot re-rendered with the added `nav-charcoal` token aliases so the dark rail classes resolve correctly.
- **Inicio:** unified palette and Warm Sand rail, attention queue dominant with one accent per row, flat grouped operational summary without nested bordered boxes, assistant health aligned in a balanced 12-column grid so no L-shaped gap remains, explicit `Asistente activo`, white 64 px header with stronger title hierarchy and distinct health/account controls.
- **Contrast decisions:** muted text darkened to `#6B6158` to pass AA on canvas/inset/hover/Warm Sand; brand solid passes white-text AA at 4.67:1; brand text on soft fill uses primary text/brand-pressed (not `#C84B2C` normal text); success/warning solids are indicator-only, semantic text on soft fills passes AA.

## Selection gate

1. Choose rail surface: **Warm Sand** or **Soft Charcoal** (both Bandeja screens use identical content/layout).
2. Confirm any final token adjustments/contrast acceptance.
3. Freeze merged token map + component/status specification; continue in selected project for remaining approved screens.
4. Only after design approval implement ACME-compatible tokens/theme and components in the app.
