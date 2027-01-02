# Generated Stitch Warm Coral Hospitality (Frozen) — full desktop batch

> Design deliverable for #312. **Status: frozen design system + full desktop coverage generated (61 screens/states); maintainer approved moving forward.** Mobile/responsive pass is tracked separately in #313. No app/theme/component code changed.

- **Stitch project:** Wasistant — Warm Coral Hospitality (Frozen) — 2027-01-01 (`1949728591115749002`) — landing, v2, direction and merged projects remain untouched.
- **Project link:** https://stitch.withgoogle.com/projects/1949728591115749002
- **Local env key:** `STITCH_WARM_CORAL_FINAL_PROJECT_ID` (stored in gitignored `.env`).
- **Prompt source:** [`PROMPTS.md`](./PROMPTS.md) (prompts 1–61), [`DESIGN.md`](./DESIGN.md), [`tailwind.config.js`](./tailwind.config.js) seeded in Canvas.
- **Prompt hashes:** shortened to 12 hex chars for registry readability and to avoid the repo secret scanner treating 64-char SHA-256 digests as credentials; full hashes remain in each workflow artifact manifest.
- **Workflow runs:**
  - `53221418598`: new project + DESIGN.md/tailwind seed + main batch prompts 1–12; targeted V2 edit `53224268012` (Conocimiento two-row filters).
  - `53232848981`: prompts 13–33 — Conocimiento/Asistente/Ajustes secondary views, dialogs and states.
  - `53234874488`: prompts 34–42 — Bandeja/Clientes/Catálogo/Inicio state boards + Ayuda search results.
  - `53236043430`: prompts 43–61 — Ayuda no-results + all 18 remaining published guide articles.
- **Frozen default:** Warm Sand rail; Soft Charcoal retained only as future opt-in High-Contrast / Ops Mode.
- **Post-freeze focus-ring correction (#315):** focus ring changed from `#E06344` (failed 3:1 on Warm Sand/Hover/Inset) to `#B13E22` (passes all supported surfaces, minimum 4.43:1 on Warm Sand), keeping the 2 px outline / 2 px offset. Screenshots for prompts 1, 2, 15, 16, 18, 26, 32 and 40 were re-rendered from the existing Stitch HTML with the updated `tailwind.config.js`; Stitch node IDs and prompt hashes are unchanged.
- **Mobile pass:** separate follow-up issue #313. The historical Stitch Canvas seed still carries the pre-#315 `DESIGN.md`; #313 must use the updated repository `DESIGN.md` + `tailwind.config.js` (focus ring `#B13E22`) rather than relying on the old seed.

## 1. Main batch (prompts 1–12)

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 (12 hex) | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 1 | 00A Design System Foundations | `node_15843710062382451437` | `screens/00a-design-system-foundations/DesignSystemFoundations.html` | `6a8617cb6118` | [00a-design-system-foundations.png](./screenshots/00a-design-system-foundations.png) |
| 2 | 00B Shared Shell & Interaction Patterns | `node_7267519240814633116` | `screens/00b-shared-shell-patterns/SharedShellPatterns.html` | `6f1b3e5b2df8` | [00b-shell-interaction-patterns.png](./screenshots/00b-shell-interaction-patterns.png) |
| 3 | 01 Inicio | `node_11084109524974934891` | `screens/01-inicio/Inicio.html` | `33fc616f1715` | [01-inicio.png](./screenshots/01-inicio.png) |
| 4 | 02 Bandeja | `node_10800795956293657211` | `screens/02-bandeja/Bandeja.html` | `312b65a9fb34` | [02-bandeja.png](./screenshots/02-bandeja.png) |
| 5 | 03 Clientes | `node_12919758862578410607` | `screens/03-clientes/Clientes.html` | `b4961176007e` | [03-clientes.png](./screenshots/03-clientes.png) |
| 6 | 04 Catálogo · Cuadrícula | `node_7913990706720018086` | `screens/04-catalogo/Catalogo.html` | `1b44478af510` | [04-catalogo-cuadricula.png](./screenshots/04-catalogo-cuadricula.png) |
| 7 | 04b Catálogo · Lista | `node_13654902390000100478` | `screens/04b-catalogo-lista/CatalogoLista.html` | `62966822de19` | [04b-catalogo-lista.png](./screenshots/04b-catalogo-lista.png) |
| 8 | 05 Conocimiento · Preguntas | `node_9306677677199989815` | `screens/05-conocimiento-preguntas/ConocimientoPreguntas.html` | `cd6970e4ca9a` (original generation) / `3d2b9c9f0537` (current prompt, two-row filter edit) | [05-conocimiento-preguntas.png](./screenshots/05-conocimiento-preguntas.png) |
| 9 | 06 Asistente · Personalidad | `node_5575410881048465807` | `screens/06-asistente-personalidad/AsistentePersonalidad.html` | `a615ac96260d` | [06-asistente-personalidad.png](./screenshots/06-asistente-personalidad.png) |
| 10 | 07 Ayuda · Centro de ayuda | `node_2130517253635727410` | `screens/07-ayuda/Ayuda.html` | `d9ddd819037e` | [07-ayuda-centro.png](./screenshots/07-ayuda-centro.png) |
| 11 | 07b Ayuda · Artículo | `node_14291353737423766103` | `screens/07b-ayuda-articulo/AyudaArticulo.html` | `431d4efbee20` | [07b-ayuda-articulo.png](./screenshots/07b-ayuda-articulo.png) |
| 12 | 08 Ajustes · Sistema | `node_1922546643456936435` | `screens/08-ajustes-sistema/AjustesSistema.html` | `a0bdc001e4fa` | [08-ajustes-sistema.png](./screenshots/08-ajustes-sistema.png) |

## 2. Secondary views, dialogs and states (prompts 13–33)

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 (12 hex) | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 13 | 05 Conocimiento · Traducciones ES/EN | `node_9035395515678526167` | `screens/05b-conocimiento-traducciones/ConocimientoTraducciones.html` | `c6c7408f0af1` | [13-05-conocimiento-traducciones-es-en.png](./screenshots/secondary/13-05-conocimiento-traducciones-es-en.png) |
| 14 | 05 Conocimiento · Por enseñar | `node_11669583405715618468` | `screens/05c-conocimiento-por-ensenar/ConocimientoPorEnsenar.html` | `fa4dbca45018` | [14-05-conocimiento-por-ensenar.png](./screenshots/secondary/14-05-conocimiento-por-ensenar.png) |
| 15 | 05 Conocimiento · Por enseñar · Descartar dialog | `node_712219750783450413` | `screens/05d-conocimiento-por-ensenar-descartar/ConocimientoPorEnsenarDescartar.html` | `f1bae8c94b60` | [15-05-conocimiento-por-ensenar-descartar-dialog.png](./screenshots/secondary/15-05-conocimiento-por-ensenar-descartar-dialog.png) |
| 16 | 05 Conocimiento · Por enseñar · Vincular dialog | `node_4006120054061466695` | `screens/05e-conocimiento-por-ensenar-vincular/ConocimientoPorEnsenarVincular.html` | `23bf703322f2` | [16-05-conocimiento-por-ensenar-vincular-dialog.png](./screenshots/secondary/16-05-conocimiento-por-ensenar-vincular-dialog.png) |
| 17 | 05 Conocimiento · Información y políticas | `node_15529275274644400128` | `screens/05f-conocimiento-informacion-politicas/ConocimientoInformacionPoliticas.html` | `15ae576c82f4` | [17-05-conocimiento-informacion-y-politicas.png](./screenshots/secondary/17-05-conocimiento-informacion-y-politicas.png) |
| 18 | 05 Conocimiento · Preguntas · Nueva pregunta | `node_16596717498873687522` | `screens/05g-conocimiento-preguntas-nueva/ConocimientoPreguntasNueva.html` | `aa678ad85729` | [18-05-conocimiento-preguntas-nueva-pregunta.png](./screenshots/secondary/18-05-conocimiento-preguntas-nueva-pregunta.png) |
| 19 | 05 Conocimiento · Preguntas · Conflicto de edición | `node_8497703315530807832` | `screens/05h-conocimiento-preguntas-conflicto/ConocimientoPreguntasConflicto.html` | `45f8c482d686` | [19-05-conocimiento-preguntas-conflicto-de-edicion.png](./screenshots/secondary/19-05-conocimiento-preguntas-conflicto-de-edicion.png) |
| 20 | 05 Conocimiento · Preguntas · Archivadas | `node_591645894608136107` | `screens/05i-conocimiento-preguntas-archivadas/ConocimientoPreguntasArchivadas.html` | `9c9ba0621c39` | [20-05-conocimiento-preguntas-archivadas.png](./screenshots/secondary/20-05-conocimiento-preguntas-archivadas.png) |
| 21 | 06 Asistente · Reservas | `node_8256452645349050271` | `screens/06b-asistente-reservas/AsistenteReservas.html` | `f27d19444b04` | [21-06-asistente-reservas.png](./screenshots/secondary/21-06-asistente-reservas.png) |
| 22 | 06 Asistente · Atención humana | `node_10506847397630113582` | `screens/06c-asistente-atencion-humana/AsistenteAtencionHumana.html` | `d8dd94c1c3b5` | [22-06-asistente-atencion-humana.png](./screenshots/secondary/22-06-asistente-atencion-humana.png) |
| 23 | 06 Asistente · Si no sabe | `node_13512680020762583486` | `screens/06d-asistente-si-no-sabe/AsistenteSiNoSabe.html` | `c5264a3d0406` | [23-06-asistente-si-no-sabe.png](./screenshots/secondary/23-06-asistente-si-no-sabe.png) |
| 24 | 06 Asistente · Probar borrador v4 | `node_5794857067666541650` | `screens/06e-asistente-probar-borrador/AsistenteProbarBorrador.html` | `303bc47029cb` | [24-06-asistente-probar-borrador-v4.png](./screenshots/secondary/24-06-asistente-probar-borrador-v4.png) |
| 25 | 08 Ajustes · Contenido legal | `node_8753676214605589823` | `screens/08b-ajustes-contenido-legal/AjustesContenidoLegal.html` | `bd8a7875c48e` | [25-08-ajustes-contenido-legal.png](./screenshots/secondary/25-08-ajustes-contenido-legal.png) |
| 26 | 08 Ajustes · Contenido legal · Aprobar dialog | `node_14624739957774514671` | `screens/08c-ajustes-contenido-legal-aprobar/AjustesContenidoLegalAprobar.html` | `ed86b23b7e15` | [26-08-ajustes-contenido-legal-aprobar-dialog.png](./screenshots/secondary/26-08-ajustes-contenido-legal-aprobar-dialog.png) |
| 27 | 08 Ajustes · Sistema · Avisos | `node_7096393472707250902` | `screens/08d-ajustes-sistema-avisos/AjustesSistemaAvisos.html` | `4bedaa779006` | [27-08-ajustes-sistema-avisos.png](./screenshots/secondary/27-08-ajustes-sistema-avisos.png) |
| 28 | 08 Ajustes · Sistema · Integraciones | `node_15189544375788838623` | `screens/08e-ajustes-sistema-integraciones/AjustesSistemaIntegraciones.html` | `a8f80de4734a` | [28-08-ajustes-sistema-integraciones.png](./screenshots/secondary/28-08-ajustes-sistema-integraciones.png) |
| 29 | 08 Ajustes · Sistema · Estado del servicio | `node_2921993197847112570` | `screens/08f-ajustes-sistema-estado/AjustesSistemaEstado.html` | `1db77e890401` | [29-08-ajustes-sistema-estado-del-servicio.png](./screenshots/secondary/29-08-ajustes-sistema-estado-del-servicio.png) |
| 30 | 08 Ajustes · Sistema · Cuenta | `node_14313018428456444978` | `screens/08g-ajustes-sistema-cuenta/AjustesSistemaCuenta.html` | `69dea0707f50` | [30-08-ajustes-sistema-cuenta.png](./screenshots/secondary/30-08-ajustes-sistema-cuenta.png) |
| 31 | 08 Ajustes · Sistema · Avanzado | `node_14803771858859432117` | `screens/08h-ajustes-sistema-avanzado/AjustesSistemaAvanzado.html` | `15bc65f799d4` | [31-08-ajustes-sistema-avanzado.png](./screenshots/secondary/31-08-ajustes-sistema-avanzado.png) |
| 32 | 08 Ajustes · Sistema · Cambio de paquete dialog | `node_13320821778240833036` | `screens/08i-ajustes-sistema-cambio-paquete/AjustesSistemaCambioPaquete.html` | `9b0ad09a4400` | [32-08-ajustes-sistema-cambio-de-paquete-dialog.png](./screenshots/secondary/32-08-ajustes-sistema-cambio-de-paquete-dialog.png) |
| 33 | 08 Ajustes · Sistema · Revisar y publicar | `node_14379657243044325062` | `screens/08j-ajustes-sistema-revisar-publicar/AjustesSistemaRevisarPublicar.html` | `6ff67f69184a` | [33-08-ajustes-sistema-revisar-y-publicar.png](./screenshots/secondary/33-08-ajustes-sistema-revisar-y-publicar.png) |

## 3. State boards and Ayuda search (prompts 34–42)

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 (12 hex) | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 34 | 02 Bandeja · Estados de datos | `node_5600690005494825105` | `screens/02b-bandeja-estados/BandejaEstados.html` | `8b5e83587f73` | [34-02-bandeja-estados-de-datos.png](./screenshots/secondary/34-02-bandeja-estados-de-datos.png) |
| 35 | 02 Bandeja · Conversación humana y envío | `node_16224639486476931082` | `screens/02c-bandeja-conversacion-humana/BandejaConversacionHumana.html` | `9687e9206141` | [35-02-bandeja-conversacion-humana-y-envio.png](./screenshots/secondary/35-02-bandeja-conversacion-humana-y-envio.png) |
| 36 | 03 Clientes · Tablero | `node_8840690465239752212` | `screens/03b-clientes-tablero/ClientesTablero.html` | `f6c69231fcf6` | [36-03-clientes-tablero.png](./screenshots/secondary/36-03-clientes-tablero.png) |
| 37 | 03 Clientes · Estados y variantes | `node_14681424163256493398` | `screens/03c-clientes-estados/ClientesEstados.html` | `8a1b7c67acd8` | [37-03-clientes-estados-y-variantes.png](./screenshots/secondary/37-03-clientes-estados-y-variantes.png) |
| 38 | 04 Catálogo · Crear/editar elemento | `node_14207387210338707561` | `screens/04c-catalogo-editar-elemento/CatalogoEditarElemento.html` | `5541798013df` | [38-04-catalogo-crear-editar-elemento.png](./screenshots/secondary/38-04-catalogo-crear-editar-elemento.png) |
| 39 | 04 Catálogo · Importar CSV | `node_3159578708978770742` | `screens/04d-catalogo-importar-csv/CatalogoImportarCSV.html` | `610852f5ea29` | [39-04-catalogo-importar-csv.png](./screenshots/secondary/39-04-catalogo-importar-csv.png) |
| 40 | 04 Catálogo · Diálogos y estados | `node_18173824519984233248` | `screens/04e-catalogo-dialogos-estados/CatalogoDialogosEstados.html` | `838243d97bff` | [40-04-catalogo-dialogos-y-estados.png](./screenshots/secondary/40-04-catalogo-dialogos-y-estados.png) |
| 41 | 01 Inicio · Estados | `node_10342021958536591781` | `screens/01b-inicio-estados/InicioEstados.html` | `4af1a5efed1d` | [41-01-inicio-estados.png](./screenshots/secondary/41-01-inicio-estados.png) |
| 42 | 07 Ayuda · Resultados de búsqueda | `node_8847413629745031197` | `screens/07c-ayuda-resultados/AyudaResultados.html` | `1573db8f3cbf` | [42-07-ayuda-resultados-de-busqueda.png](./screenshots/secondary/42-07-ayuda-resultados-de-busqueda.png) |

## 4. Ayuda guide articles (prompts 43–61)

| # | Screen | Stitch canvas node | `sourceUri` | Prompt SHA-256 (12 hex) | Screenshot |
| --- | --- | --- | --- | --- | --- |
| 43 | 07 Ayuda · Búsqueda sin resultados | `node_16819767967452509338` | `screens/07d-ayuda-sin-resultados/AyudaSinResultados.html` | `d46c8641e792` | [43-07-ayuda-busqueda-sin-resultados.png](./screenshots/secondary/43-07-ayuda-busqueda-sin-resultados.png) |
| 44 | 07b Ayuda · Artículo — Conocimiento | `node_3561621464660593516` | `screens/07e-ayuda-articulo-conocimiento/AyudaArticuloConocimiento.html` | `27891048a353` | [44-07b-ayuda-articulo-conocimiento.png](./screenshots/secondary/44-07b-ayuda-articulo-conocimiento.png) |
| 45 | 07b Ayuda · Artículo — Traducciones ES/EN | `node_3615743674401538688` | `screens/07f-ayuda-articulo-traducciones/AyudaArticuloTraducciones.html` | `fbbe28d8c049` | [45-07b-ayuda-articulo-traducciones-es-en.png](./screenshots/secondary/45-07b-ayuda-articulo-traducciones-es-en.png) |
| 46 | 07b Ayuda · Artículo — Preguntas archivadas | `node_17642485383263378206` | `screens/07g-ayuda-articulo-preguntas-archivadas/AyudaArticuloPreguntasArchivadas.html` | `240e6a95ca31` | [46-07b-ayuda-articulo-preguntas-archivadas.png](./screenshots/secondary/46-07b-ayuda-articulo-preguntas-archivadas.png) |
| 47 | 07b Ayuda · Artículo — Editar horarios y políticas | `node_8609568285837789125` | `screens/07h-ayuda-articulo-editar-horarios-politicas/AyudaArticuloEditarHorariosPoliticas.html` | `158b87daf9e5` | [47-07b-ayuda-articulo-editar-horarios-y-politicas.png](./screenshots/secondary/47-07b-ayuda-articulo-editar-horarios-y-politicas.png) |
| 48 | 07b Ayuda · Artículo — Duplicados, validación y vista previa | `node_5945097610572451843` | `screens/07i-ayuda-articulo-duplicados-validacion-vista-previa/AyudaArticuloDuplicadosValidacionVistaPrevia.html` | `247ebc6b931f` | [48-07b-ayuda-articulo-duplicados-validacion-y-vista-previa.png](./screenshots/secondary/48-07b-ayuda-articulo-duplicados-validacion-y-vista-previa.png) |
| 49 | 07b Ayuda · Artículo — Preguntas sin respuesta | `node_11318090942967512878` | `screens/07j-ayuda-articulo-preguntas-sin-respuesta/AyudaArticuloPreguntasSinRespuesta.html` | `925a2d6973cf` | [49-07b-ayuda-articulo-preguntas-sin-respuesta.png](./screenshots/secondary/49-07b-ayuda-articulo-preguntas-sin-respuesta.png) |
| 50 | 07b Ayuda · Artículo — Comportamiento del asistente | `node_9248569107136134495` | `screens/07k-ayuda-articulo-comportamiento-asistente/AyudaArticuloComportamientoAsistente.html` | `8ce425d05e1f` | [50-07b-ayuda-articulo-comportamiento-del-asistente.png](./screenshots/secondary/50-07b-ayuda-articulo-comportamiento-del-asistente.png) |
| 51 | 07b Ayuda · Artículo — Datos que pide el asistente | `node_10649831613506661876` | `screens/07l-ayuda-articulo-datos-pide-asistente/AyudaArticuloDatosPideAsistente.html` | `e59567a76f70` | [51-07b-ayuda-articulo-datos-que-pide-el-asistente.png](./screenshots/secondary/51-07b-ayuda-articulo-datos-que-pide-el-asistente.png) |
| 52 | 07b Ayuda · Artículo — Probar el asistente | `node_13953978752180452396` | `screens/07m-ayuda-articulo-probar-asistente/AyudaArticuloProbarAsistente.html` | `f73c984af461` | [52-07b-ayuda-articulo-probar-el-asistente.png](./screenshots/secondary/52-07b-ayuda-articulo-probar-el-asistente.png) |
| 53 | 07b Ayuda · Artículo — Reglas de seguridad bloqueadas | `node_7738126192244222360` | `screens/07n-ayuda-articulo-reglas-seguridad-bloqueadas/AyudaArticuloReglasSeguridadBloqueadas.html` | `fd370cba62b1` | [53-07b-ayuda-articulo-reglas-de-seguridad-bloqueadas.png](./screenshots/secondary/53-07b-ayuda-articulo-reglas-de-seguridad-bloqueadas.png) |
| 54 | 07b Ayuda · Artículo — Atención humana | `node_7328060716546179837` | `screens/07o-ayuda-articulo-atencion-humana/AyudaArticuloAtencionHumana.html` | `7bbcfe24a070` | [54-07b-ayuda-articulo-atencion-humana.png](./screenshots/secondary/54-07b-ayuda-articulo-atencion-humana.png) |
| 55 | 07b Ayuda · Artículo — Información y políticas | `node_9310384573569248439` | `screens/07p-ayuda-articulo-informacion-politicas/AyudaArticuloInformacionPoliticas.html` | `5afb4733a500` | [55-07b-ayuda-articulo-informacion-y-politicas.png](./screenshots/secondary/55-07b-ayuda-articulo-informacion-y-politicas.png) |
| 56 | 07b Ayuda · Artículo — WhatsApp, salud e integraciones | `node_3109790063543771459` | `screens/07q-ayuda-articulo-whatsapp-salud-integraciones/AyudaArticuloWhatsappSaludIntegraciones.html` | `99064c0d185c` | [56-07b-ayuda-articulo-whatsapp-salud-e-integraciones.png](./screenshots/secondary/56-07b-ayuda-articulo-whatsapp-salud-e-integraciones.png) |
| 57 | 07b Ayuda · Artículo — Tipo de negocio y paquete | `node_17593554134319260294` | `screens/07r-ayuda-articulo-tipo-negocio-paquete/AyudaArticuloTipoNegocioPaquete.html` | `8b5b4529b464` | [57-07b-ayuda-articulo-tipo-de-negocio-y-paquete.png](./screenshots/secondary/57-07b-ayuda-articulo-tipo-de-negocio-y-paquete.png) |
| 58 | 07b Ayuda · Artículo — Avisos al dueño y webhooks | `node_16515002972861946251` | `screens/07s-ayuda-articulo-avisos-dueno-webhooks/AyudaArticuloAvisosDuenoWebhooks.html` | `aea75368a804` | [58-07b-ayuda-articulo-avisos-al-dueno-y-webhooks.png](./screenshots/secondary/58-07b-ayuda-articulo-avisos-al-dueno-y-webhooks.png) |
| 59 | 07b Ayuda · Artículo — Integraciones y estado real | `node_11664388936893730667` | `screens/07t-ayuda-articulo-integraciones-estado-real/AyudaArticuloIntegracionesEstadoReal.html` | `e0ab6ff08b3c` | [59-07b-ayuda-articulo-integraciones-y-estado-real.png](./screenshots/secondary/59-07b-ayuda-articulo-integraciones-y-estado-real.png) |
| 60 | 07b Ayuda · Artículo — Validación y cambios sin publicar | `node_6647162847975948124` | `screens/07u-ayuda-articulo-validacion-cambios-sin-publicar/AyudaArticuloValidacionCambiosSinPublicar.html` | `88bbcc37268a` | [60-07b-ayuda-articulo-validacion-y-cambios-sin-publicar.png](./screenshots/secondary/60-07b-ayuda-articulo-validacion-y-cambios-sin-publicar.png) |
| 61 | 07b Ayuda · Artículo — Cuenta y legal | `node_1692226004596194558` | `screens/07v-ayuda-articulo-cuenta-legal/AyudaArticuloCuentaLegal.html` | `584727358b21` | [61-07b-ayuda-articulo-cuenta-y-legal.png](./screenshots/secondary/61-07b-ayuda-articulo-cuenta-y-legal.png) |

## Coverage notes

- **Conocimiento (13–20):** Traducciones ES/EN pair editor, Por enseñar gaps + Descartar/Vincular dialogs, Información y políticas, Nueva pregunta create mode, conflicto de edición, Preguntas archivadas/restaurar.
- **Asistente (21–24):** Reservas requested data + package recommendations, Atención humana live handoff health + locked safety rules, Si no sabe fallback, Probar borrador v4 simulator with draft indicator and safety/allergy behavior.
- **Ajustes (25–33):** Contenido legal editor + approval dialog, Sistema Avisos/Integraciones/Estado del servicio/Cuenta/Avanzado, pack-change AlertDialog, Revisar y publicar validation/diff review.
- **States (34–42):** Bandeja data states board + human-owned/sending/error/context states; Clientes Tablero + states; Catálogo create/edit sheet, CSV import preview/errors/duplicate policy, dialogs/states; Inicio states; Ayuda search results and no-results.
- **Ayuda (43–61):** Search no-results plus article layouts for all 18 remaining published guides using approved guide copy/links.
- **Frozen final polish:** Warm Sand default; unified `#C84B2C` brand ramp; 3-surface rule; muted text `#6B6158`; semantic status separation; Bandeja filter chips fit, severe allergy danger stripe/badge, Info-slate assistant ownership dots; Conocimiento two-row filters.

## Next gate

1. ~~Maintainer review/approval of complete desktop batch (prompts 1–61).~~ Approved to move forward.
2. Mobile/responsive translation pass in #313 (feasibility/same-project decision first).
3. After merge: implement ACME-compatible tokens/theme + components, then screen redesigns.
