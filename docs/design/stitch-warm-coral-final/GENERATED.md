# Generated Stitch Warm Coral Hospitality (Frozen) — final batch

> Design deliverable for #312. **Status: frozen design system + 12-screen final batch generated; awaiting explicit maintainer approval before implementation.** No app/theme/component code changed.

- **Stitch project:** Wasistant — Warm Coral Hospitality (Frozen) — 2027-01-01 (`1949728591115749002`) — new Canvas project; landing, v2, direction exploration and merged candidate projects remain untouched.
- **Project link:** https://stitch.withgoogle.com/projects/1949728591115749002
- **Local env key:** `STITCH_WARM_CORAL_FINAL_PROJECT_ID` (stored in gitignored `.env`).
- **Prompt source:** [`PROMPTS.md`](./PROMPTS.md) with [`DESIGN.md`](./DESIGN.md) + [`tailwind.config.js`](./tailwind.config.js), both seeded into Canvas.
- **Workflow runs:** `53221418598` (`project_mode=new-canvas`, `prompt_set=warm-coral-final`, `prompts=1-12`, `device_type=DESKTOP`); targeted V2 edit `53224268012` (Conocimiento two-row filters, no truncation).
- **Frozen default:** Warm Sand rail; Soft Charcoal retained only as future opt-in High-Contrast / Ops Mode.

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 1 | 00A · Design System Foundations | `node_15843710062382451437` | `screens/00a-design-system-foundations/DesignSystemFoundations.html` | `6a8617cb6118e067bf68284ed501ebbb4766e708accfdbe5fb782f7e3de47216` | [00a-design-system-foundations.png](./screenshots/00a-design-system-foundations.png) |
| 2 | 00B · Shared Shell & Interaction Patterns | `node_7267519240814633116` | `screens/00b-shared-shell-patterns/SharedShellPatterns.html` | `6f1b3e5b2df82084e5686e6243b71b5f68d90d0d2ed4388b43ba12939b8406b9` | [00b-shell-interaction-patterns.png](./screenshots/00b-shell-interaction-patterns.png) |
| 3 | 01 Inicio | `node_11084109524974934891` | `screens/01-inicio/Inicio.html` | `33fc616f171565b79b78035570511c0db55218f0a96215ffc4fe03e3e67d5229` | [01-inicio.png](./screenshots/01-inicio.png) |
| 4 | 02 Bandeja | `node_10800795956293657211` | `screens/02-bandeja/Bandeja.html` | `312b65a9fb34ed3cfdfde43e22d29762781c2eb74eadecdf4dd41a51e100d6f7` | [02-bandeja.png](./screenshots/02-bandeja.png) |
| 5 | 03 Clientes | `node_12919758862578410607` | `screens/03-clientes/Clientes.html` | `b4961176007e341bcfed86cc538d0000280d06372bb40425ed7d2fcbe50954b7` | [03-clientes.png](./screenshots/03-clientes.png) |
| 6 | 04 Catálogo · Cuadrícula | `node_7913990706720018086` | `screens/04-catalogo/Catalogo.html` | `1b44478af510e0e6d7c1da3833bd8a98360c5a5460c3055cda35d1da4394df97` | [04-catalogo-cuadricula.png](./screenshots/04-catalogo-cuadricula.png) |
| 7 | 04b Catálogo · Lista | `node_13654902390000100478` | `screens/04b-catalogo-lista/CatalogoLista.html` | `62966822de19ede3464a5dbd7f360277f01a0d950940cc49dbd6e80236062f66` | [04b-catalogo-lista.png](./screenshots/04b-catalogo-lista.png) |
| 8 | 05 Conocimiento · Preguntas | `node_9306677677199989815` | `screens/05-conocimiento-preguntas/ConocimientoPreguntas.html` | `cd6970e4ca9a36b9bca122eed3fe9e54718ad476bb948c5cf0c10e8acb64ff0d` | [05-conocimiento-preguntas.png](./screenshots/05-conocimiento-preguntas.png) |
| 9 | 06 Asistente · Personalidad | `node_5575410881048465807` | `screens/06-asistente-personalidad/AsistentePersonalidad.html` | `a615ac96260d973b4fdfed741edaa9fbe1065ec743a7ef583004e044a4dce6ee` | [06-asistente-personalidad.png](./screenshots/06-asistente-personalidad.png) |
| 10 | 07 Ayuda · Centro de ayuda | `node_2130517253635727410` | `screens/07-ayuda/Ayuda.html` | `d9ddd819037e640034d467b801abdf63606bb41f0db9e6f0a932302b8c027f70` | [07-ayuda-centro.png](./screenshots/07-ayuda-centro.png) |
| 11 | 07b Ayuda · Artículo | `node_14291353737423766103` | `screens/07b-ayuda-articulo/AyudaArticulo.html` | `431d4efbee2060d316937245a6593aede628c08cae4eaeafd5b9b71f6f536cde` | [07b-ayuda-articulo.png](./screenshots/07b-ayuda-articulo.png) |
| 12 | 08 Ajustes · Sistema | `node_1922546643456936435` | `screens/08-ajustes-sistema/AjustesSistema.html` | `a0bdc001e4fabbd9b3396cb2b034a896fc23202091977b5bf22ff558b5db0a24` | [08-ajustes-sistema.png](./screenshots/08-ajustes-sistema.png) |

## Final freeze implementation notes

- **Unified brand ramp:** `#C84B2C` action/active indicator, `#B13E22` hover, `#96331B` pressed, `#FDECE7` soft fill, `#F6C7BA` soft border, `#E06344` focus ring; no competing brick-red CTA vs bright-coral accent.
- **Three-surface system:** Warm Sand default rail `#E9DED3` (divider `#D6C8BA`), warm paper canvas `#F7F5F2`, white elevated surfaces `#FFFFFF` with hairline border `#E4DCD3`, subtle inset `#F2EDE7`, hover `#EFE9E2`; Soft Charcoal `#292522` documented as future mode only.
- **Typography/contrast:** Plus Jakarta Sans, compact ACME radii; muted text `#6B6158` passes AA across light surfaces/sand; primary action white text 4.67:1; semantic statuses independent (success/warning/danger/info/human); danger allergy text `#961C1C` on `#FDECEC` and warning text `#8A5600` on `#FDF5E3`; success/warning solids not used as white-text backgrounds.
- **Bandeja final polish verified:** all four filter chips `Todas`, `Asistente`, `Atención`, `Conmigo` fit on one line without clipping; Sophia Miller severe allergy row uses calm row + 3 px Danger stripe + compact Danger `Alergia grave` badge paired with compact Warning `Espera atención`; `Asistente` ownership dots use Info blue/slate `#2B6CB0` while header `Asistente activo` remains Success green.
- **Inicio:** action queue dominant, severe allergy uses Danger signal, flat grouped `Resumen operativo` without nested borders, assistant health aligned in balanced 12-column grid; white 64 px header with stronger title and distinct health/account controls.
- **Other screens:** Clientes master-detail separates completeness/lifecycle/request; Catálogo grid + approved list view with declaration vs review semantics; Conocimiento master-detail with two-row filters fixed via edit; Asistente Personalidad with lifecycle/test context; Ayuda center + article; Ajustes with concrete draft diff, grouped nav, WhatsApp integration panel and unsaved bar.
- **Foundations:** 00A design-system foundations and 00B shell/interaction patterns use the frozen Warm Sand system; 00B explicitly labels Soft Charcoal as future optional mode only.

## Next gate

1. Explicit maintainer approval of final frozen token/component spec and 12-screen batch.
2. Secondary views/states and mobile feasibility pass.
3. After approval: implement ACME-compatible tokens/theme + components in app (no page-local colors), then screen redesigns.
