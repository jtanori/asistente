# Generated Stitch v2 screens — desktop batch

> Design iteration for #312 after the full dashboard UX/UI audit. **Status: generated and reviewed for v2; pending explicit maintainer approval.** Do not start UI implementation (#310/#311 or follow-ups) until the designs are approved.

- **Stitch project:** Wasistant Dashboard Redesign v2 — 2027-01-01 (`4436908349140027519`) — new Canvas project; landing project `983153852062861877` and its screens remain untouched.
- **Project link:** https://stitch.withgoogle.com/projects/4436908349140027519
- **Prompt source:** [`PROMPTS.md`](./PROMPTS.md) with [`DESIGN.md`](./DESIGN.md); seeded into the project as `DESIGN.md` (Canvas V2 `file_save` + `canvas_add`).
- **Workflow runs:** `53185864441` (project creation + DESIGN.md seed + prompt 1), `53186557725` (prompts 2–12), targeted V2 edit `53193502681` (Conocimiento filters); Bandeja viewport fix verified in `53192321652`.
- **Canvas protocol:** Stitch Canvas V2 (`DESIGN_V2` project, `/mcp/v2`: `conversation_send_message` + `canvas_list` + `file_get`), desktop 1440 px.

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 1 | 00A · Design System Foundations | `node_4916535367302409321` | `screens/design-system-foundations/DesignSystemFoundations.html` | `8e6fcb49d25e61504fdd670d701667cb27e7da2b642f0cf6f86273d7823b2584` | [00a-design-system-foundations.png](./screenshots/00a-design-system-foundations.png) |
| 2 | 00B · Shared Shell & Interaction Patterns | `node_6588364588986647947` | `screens/shared-shell-patterns/SharedShellPatterns.html` | `a84fe6f4861c7a7c771336adb8c4f99b17016a7d5d038450cd59ce3d89b770b1` | [00b-shell-interaction-patterns.png](./screenshots/00b-shell-interaction-patterns.png) |
| 3 | 01 Inicio | `node_18259768363058363418` | `screens/inicio/Inicio.html` | `e8d3ca798b0c7940cbc8b9962cc9879c3afe91022f9bd78718c01e208ea52236` | [01-inicio.png](./screenshots/01-inicio.png) |
| 4 | 02 Bandeja | `node_2334478868810805796` | `screens/bandeja/Bandeja.html` | `981170787764aead54f4296ff1870d25903b83424a86ccbd4961b6ef643d71c2` | [02-bandeja.png](./screenshots/02-bandeja.png) |
| 5 | 03 Clientes | `node_12419806681278490774` | `screens/clientes/Clientes.html` | `94b119149c858e088d7a2ec7fc06dedfd921ef7a6c715f17fc4426b9a39e947c` | [03-clientes.png](./screenshots/03-clientes.png) |
| 6 | 04 Catálogo · Cuadrícula | `node_8522492464970169709` | `screens/catalogo/CatalogoCuadricula.html` | `1b44478af510e0e6d7c1da3833bd8a98360c5a5460c3055cda35d1da4394df97` | [04-catalogo-cuadricula.png](./screenshots/04-catalogo-cuadricula.png) |
| 7 | 04b Catálogo · Lista | `node_7197402590233647666` | `screens/catalogo/CatalogoLista.html` | `62966822de19ede3464a5dbd7f360277f01a0d950940cc49dbd6e80236062f66` | [04b-catalogo-lista.png](./screenshots/04b-catalogo-lista.png) |
| 8 | 05 Conocimiento · Preguntas | `node_13429913033093234086` | `screens/conocimiento/Preguntas.html` | `27a343d62d48cf027854c5c9f9a0de8b6f3b9a7657dd845e26883bef8c74d3ea` | [05-conocimiento-preguntas.png](./screenshots/05-conocimiento-preguntas.png) |
| 9 | 06 Asistente · Personalidad | `node_4419507603237732066` | `screens/asistente/Personalidad.html` | `a615ac96260d973b4fdfed741edaa9fbe1065ec743a7ef583004e044a4dce6ee` | [06-asistente-personalidad.png](./screenshots/06-asistente-personalidad.png) |
| 10 | 07 Ayuda · Centro de ayuda | `node_2933397716920343` | `screens/ayuda/CentroDeAyuda.html` | `d9ddd819037e640034d467b801abdf63606bb41f0db9e6f0a932302b8c027f70` | [07-ayuda-centro.png](./screenshots/07-ayuda-centro.png) |
| 11 | 07b Ayuda · Artículo | `node_2251267914178067470` | `screens/ayuda/ArticuloPuestaEnMarcha.html` | `431d4efbee2060d316937245a6593aede628c08cae4eaeafd5b9b71f6f536cde` | [07b-ayuda-articulo.png](./screenshots/07b-ayuda-articulo.png) |
| 12 | 08 Ajustes · Sistema | `node_13392851229835281637` | `screens/ajustes/Sistema.html` | `62968f859b4df0d98ec9877cde22a9a3192d67fa8354b37564cf4d4b4fd44bbf` | [08-ajustes-sistema.png](./screenshots/08-ajustes-sistema.png) |

## Review notes and targeted edits

- **Approved direction decisions:** Plus Jakarta Sans retained; light warm-neutral + teal direction with stronger surface/tonal hierarchy; ACME compact radius scale retained; Catalog list view included as a real view; Help article layout included.
- **ACME compatibility guardrail:** v2 `DESIGN.md` semantic roles are intended to map into `packages/ui/src/theme.css` and the token-parity/contrast gates; no raw colors or arbitrary radius utilities are permitted in application components. Production token changes remain implementation work after design approval.
- **Foundations:** 00A establishes the v2 surface hierarchy, typography scale, action/form patterns, operational vs configuration status families, and separate allergen declaration vs review semantics. 00B establishes the shared shell, configuration lifecycle, operational patterns, page header/filter/bulk patterns and density modes.
- **Shell/navigation:** sidebar uses the navigation surface with stronger active selected surface/left accent; parent labels remain icon + left-aligned label + chevron; topbar health label is explicit `Asistente activo`; submenu-only navigation is preserved for Conocimiento/Asistente/Ajustes.
- **Inicio:** action queue (`Requiere tu atención`) is the dominant panel; compact metrics grouped by activity/pending/system context; separate health panel with published version; time context visible.
- **Bandeja:** full-height three-column operational workspace (verified 1440×1000 with no page scroll), single-line filter chips, stronger selected/attention rows, explicit ownership transition, structured `Solicitud capturada` block, collapsible context split into Contacto / Cliente / Intención actual. Targeted V2 edit locked the viewport and kept the composer visible.
- **Clientes:** completeness, customer lifecycle and request status are separate indicators; list grouped by operational priority; reservation is the primary detail object with clear action hierarchy; compact conversation summary links to Bandeja.
- **Catálogo (grid + list):** three-level header/search/bulk hierarchy; item name/price prominent; allergen declaration separate from review status; Pasta Alfredo shows incomplete declaration + pending review warning; list view approved and implemented as a real switch.
- **Conocimiento:** master-detail workspace with list + editor; separate create mode action; integrated response preview; ES/EN language versions separate from publication; structured duplicate warning; filters fixed to two rows via targeted V2 edit so labels are not truncated.
- **Asistente:** Personalidad focuses on communication/personality with real switches; capability ownership links out to owning sections; shared lifecycle header; explicit `Probar borrador v4` indicator and illustrative style preview.
- **Ayuda (home + article):** Help Center home with search/categories/recommended guides/product links; article layout with category nav, breadcrumbs, numbered steps, outline/related guides, and contextual product actions.
- **Ajustes:** shared lifecycle header with review-before-publish, concrete draft diff summary, grouped local settings nav (Negocio / Canales y comunicación / Sistema), grouped business form, distinct WhatsApp integration panel, contextual unsaved bar.

## Deferred to the next phases

1. Explicit maintainer approval/rejection notes on this v2 batch.
2. Secondary screen states (empty/loading/error/dialogs, other submenu views, additional Help articles) and mobile feasibility in the same Stitch project.
3. Only after approval: implement the shared ACME-compatible theme/tokens + parity/contrast gates, shared components, and screen redesigns according to the audit roadmap.
