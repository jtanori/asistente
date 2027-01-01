# Generated Stitch visual-direction exploration

> Design exploration for #312 — three visual directions using identical layout/content/mock data. **Status: generated, awaiting direction selection; no production theme/screen implementation started.**

## Project and screen register

| Direction | Stitch project | Env key | Screen | Canvas node | `sourceUri` | Prompt SHA-256 | Screenshot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 Warm Coral | `12246714581906465187` | `STITCH_DIRECTION_01_PROJECT_ID` | Warm Coral · Design System Board | `node_15823068893972215560` | `screens/design-system-board/DesignSystemBoard.html` | `2cb42c0c17a4d49a467b63846cc1a331287c7064c6862d7d5743e7036cb63b60` | [01-warm-coral-design-system.png](./screenshots/01-warm-coral-design-system.png) |
| 01 Warm Coral | `12246714581906465187` | `STITCH_DIRECTION_01_PROJECT_ID` | Warm Coral · Inicio | `node_12823118680092172277` | `screens/inicio/Inicio.html` | `0d10ff9d2262d44f1b536adb41403694d5cdd2df9b9c7312417eb8743e30b970` | [01-warm-coral-inicio.png](./screenshots/01-warm-coral-inicio.png) |
| 02 Terracotta Hospitality | `13623776400233396092` | `STITCH_DIRECTION_02_PROJECT_ID` | Terracotta Hospitality · Design System Board | `node_11571114672656901920` | `screens/design-system-board/DesignSystemBoard.html` | `2cb42c0c17a4d49a467b63846cc1a331287c7064c6862d7d5743e7036cb63b60` | [02-terracotta-hospitality-design-system.png](./screenshots/02-terracotta-hospitality-design-system.png) |
| 02 Terracotta Hospitality | `13623776400233396092` | `STITCH_DIRECTION_02_PROJECT_ID` | Terracotta Hospitality · Inicio | `node_3089120809150380747` | `screens/inicio/Inicio.html` | `0d10ff9d2262d44f1b536adb41403694d5cdd2df9b9c7312417eb8743e30b970` | [02-terracotta-hospitality-inicio.png](./screenshots/02-terracotta-hospitality-inicio.png) |
| 03 Charcoal & Coral | `13979704003292287724` | `STITCH_DIRECTION_03_PROJECT_ID` | Charcoal & Coral · Design System Board | `node_10806045245280775454` | `screens/design-system-board/DesignSystemBoard.html` | `2cb42c0c17a4d49a467b63846cc1a331287c7064c6862d7d5743e7036cb63b60` | [03-charcoal-coral-design-system.png](./screenshots/03-charcoal-coral-design-system.png) |
| 03 Charcoal & Coral | `13979704003292287724` | `STITCH_DIRECTION_03_PROJECT_ID` | Charcoal & Coral · Inicio | `node_3174540507041221000` | `screens/inicio/Inicio.html` | `0d10ff9d2262d44f1b536adb41403694d5cdd2df9b9c7312417eb8743e30b970` | [03-charcoal-coral-inicio.png](./screenshots/03-charcoal-coral-inicio.png) |

## Direction notes

### 01 — Warm Coral (preferred)
- Coral accent + accessible burnt-orange primary actions; warm stone sidebar, white header, warm off-white workspace, white cards, warm charcoal text.
- Most immediately warm/human while keeping the strongest familiarity and clearest brand/action separation.

### 02 — Terracotta Hospitality
- Deeper burnt-orange actions, cream/ivory surfaces, rich charcoal text; most editorial/mature and distinctive.
- Slightly more characterful; watch contrast and perceived heaviness on dense operational screens.

### 03 — Charcoal & Coral
- Dark charcoal sidebar, white header/workspace, coral accents + burnt-orange actions; strongest contrast and enterprise tone.
- Sidebar has strongest separation; confirm dark sidebar fits small-business/hospitality tone and focus/contrast states across screens.

## Accessibility and ACME guardrails

- Primary action pairs pass WCAG AA with white text (01/03 `#B83C1D` = 5.67:1; 02 `#A6411F` = 6.18:1). Bright coral is reserved for accents/selection/focus (3.18:1 on white, graphical/large only) and is never used for normal white-text body/buttons.
- Operational status colors remain separate from brand coral: success green, warning amber, critical red, information blue, human indigo.
- All direction files keep Plus Jakarta Sans and the ACME compact radius scale. Final production token values must go through `packages/ui/src/theme.css` + token-parity/contrast gates; Stitch prompts use semantic roles, not raw hex values.
- Each direction project was bootstrapped with its direction-specific `DESIGN.md` + `tailwind.config.js`; the landing project and v2 project remain untouched.

## Selection gate

1. Review the three design-system boards and Inicio compositions.
2. Select one visual direction to freeze.
3. Continue in the selected project to generate the remaining approved batch (shared shell/patterns board, 8 main screens, Catalog list view, Help article) and record final approval.
4. Only after approval implement ACME-compatible tokens/components and screen redesigns.
