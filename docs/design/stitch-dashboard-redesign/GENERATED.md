# Generated Stitch screens — desktop batch 1

> Design exploration for issue #312. **Status: generated, pending explicit maintainer approval.** Do not start UI implementation (#310/#311 or follow-ups) until the designs are approved.

- **Stitch project:** Wasistant Landing Page (`983153852062861877`) — same existing landing project; no new project created and no landing screens modified.
- **Project link:** https://stitch.withgoogle.com/projects/983153852062861877
- **Prompt source:** [`PROMPTS.md`](./PROMPTS.md) (prompts 1–8) with [`DESIGN.md`](./DESIGN.md).
- **Workflow runs:** `53095568284` (prompt 1), `53096338154` (prompts 2–8), `mode=generate`, `prompt_set=dashboard-redesign`, `device_type=DESKTOP`, existing project ID.
- **Canvas protocol:** Stitch Canvas V2 (`DESIGN_V2` project, `/mcp/v2`: `conversation_send_message` + `canvas_list` + `file_get`).

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 1 | Inicio | `node_9538829000598484754` | `screens/dashboard-inicio/DashboardInicio.html` | `c157f20557be772fcc4a13be0c4694d464b4b2ca483d9dd4256559e441d8af33` | [01-inicio.png](./screenshots/01-inicio.png) |
| 2 | Bandeja | `node_2323571988531451157` | `screens/dashboard-bandeja/DashboardBandeja.html` | `1a964468038e32684bdf54004f369f34cdbb9ccea0272422c3476898d1ba632b` | [02-bandeja.png](./screenshots/02-bandeja.png) |
| 3 | Clientes | `node_4041071082060371789` | `screens/dashboard-clientes/DashboardClientes.html` | `4ebc9db3af8dc6ab388521dab15706bc70d3b771e54a7c17b3efe64d7d3d7d62` | [03-clientes.png](./screenshots/03-clientes.png) |
| 4 | Catálogo | `node_6014520508000215032` | `screens/dashboard-catalogo/DashboardCatalogo.html` | `74ee8ac1fbab50dbbb00710b60eac6058911d2f5e8c0b6b99f26eb4fd1b2ce2e` | [04-catalogo.png](./screenshots/04-catalogo.png) |
| 5 | Conocimiento · Preguntas | `node_17652030386380272473` | `screens/dashboard-conocimiento-preguntas/DashboardConocimientoPreguntas.html` | `235ae7d83246ed0e5915425c66ccf8b28f2f06c304230a4ea162ecdd3bc9d5c6` | [05-conocimiento-preguntas.png](./screenshots/05-conocimiento-preguntas.png) |
| 6 | Asistente · Personalidad | `node_12630455041148725390` | `screens/dashboard-asistente-personalidad/DashboardAsistentePersonalidad.html` | `d2bf07bdcfb59f708fd1631c89247a58aec89f43d2ff7413759f71160d8aa79f` | [06-asistente-personalidad.png](./screenshots/06-asistente-personalidad.png) |
| 7 | Ayuda | `node_4097182653665344753` | `screens/dashboard-ayuda/DashboardAyuda.html` | `f1448444ecccd8ce2463c00ceb9a62567c9b973e3efdd8232b3e9727b1b4ab36` | [07-ayuda.png](./screenshots/07-ayuda.png) |
| 8 | Ajustes · Sistema | `node_4902383030042279744` | `screens/dashboard-ajustes-sistema/DashboardAjustesSistema.html` | `336817aa435686c433e09ead6c74f72e67ad9466aba4bbf2dc6acd68e5f73a68` | [08-ajustes-sistema.png](./screenshots/08-ajustes-sistema.png) |

## Contract review notes

- **Shell/navigation:** same 248/256 px left sidebar, Casa Pelícano tenant block, global 64 px top bar, health pill and Carlos account menu across all 8 screens. Conocimiento, Asistente and Ajustes parents show icon + left-aligned label + right chevron; only the active group is expanded with its active submenu item.
- **Submenu-only navigation:** Conocimiento shows Preguntas active and heading `Preguntas`; Asistente shows Personalidad active and heading `Personalidad`; Ajustes shows Sistema active and heading `Sistema`. No duplicate in-page tab bars on those screens.
- **Full-height views:** Bandeja and Clientes have no `PageLayout` header, exterior padding, or max-width; their columns/panels fill the viewport below the shell with differentiated surfaces (tinted list rail, white thread/detail, tinted context rail) and independent scroll regions.
- **Truthfulness:** reservation requests remain “Solicitud recibida, no confirmada”; allergy/handoff conversation stays human-attention; catalog keeps `Alérgenos sin revisar` warning; no fake integrations, charts, or simulated WhatsApp connection.
- **Review items to confirm before implementation:** Bandeja’s context rail shows an `Abrir conversación` link and Ajustes’ WhatsApp card shows `Número conectado` / `Revisar conexión`; implementation should map these to existing routes/actions or omit them if no real action exists (see #311 scope).

## Next phase (not started)

1. Explicit maintainer approval/rejection notes on these 8 screens.
2. Targeted Stitch edits for any requested changes.
3. Secondary views/states (Knowledge translations/gaps/information, Assistant reservations/handoff/fallback, Settings legal/other sections, Help states, empty/loading/error/dialogs).
4. Mobile feasibility check in the same Stitch project (or pause for approval of an alternative).
5. Only after approval: implement #310/#311 and follow-up UI issues.
