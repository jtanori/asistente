# Wasistant dashboard redesign v2 — Stitch prompts (1–12)

> Source for `dashboard-redesign-v2` in `design-system/preview/stitch.mjs`.
> Generate sequentially in the **new Canvas project seeded with DESIGN.md**.
> One prompt = one desktop 1440 px screen. Use the project DESIGN.md for all
> colors, surfaces, typography, radii, elevation, spacing and component
> semantics; do not introduce new colors, fonts, raw hex values or arbitrary
> radius utilities. Prompts describe structure, content, hierarchy and states.
> Keep the mock dataset in `DESIGN.md` consistent. Do not touch the landing
> project.

---

## PROMPT 1 — 00A Design System Foundations

Add a desktop 1440 px **design-system foundations board** to this new Canvas
project using the seeded `DESIGN.md` design system. Spanish UI labels with
English component names in small annotations are fine; this is a reference
board, not an application screen.

Show, in clearly organized groups:

1. **Brand & identity:** Wasistant wordmark/mark, Plus Jakarta Sans type roles
   (Display, Heading 1, Heading 2, Heading 3, Body, Secondary, Caption,
   Overline) with examples in Spanish, and the light-only principle.
2. **Surfaces & elevation:** swatches/comparisons for Application workspace,
   Navigation surface, Content surface, Subtle surface, Selected surface,
   Elevated surface; show how grouping uses surface contrast and borders while
   shadows are reserved for real elevation. Keep the ACME compact radius scale.
3. **Semantic status families:** separate examples for:
   - OperationalStatusBadge: customer lifecycle, availability, knowledge
     publication, translation completeness;
   - AttentionBanner/warning callout: `Requiere atención`, `Solicitud recibida,
     no confirmada`, `Faltan datos`, `Alérgenos sin revisar`;
   - Inline ownership indicator: `Asistente` teal, `Espera atención` amber,
     `La atiende una persona` indigo;
   - Configuration status family: `Producción · v3`, `Borrador v4 · No
     publicado`, `Cambios sin guardar`, validation message, publish failure;
   - SystemHealthIndicator: assistant runtime, WhatsApp channel, services.
   Label why operational and configuration statuses are different families.
4. **Actions & forms:** primary/secondary/outline/ghost/destructive buttons with
   hierarchy, disabled/loading/focus examples; inputs, select, textarea, switch,
   checkbox, validation error and helper text; clear height/spacing rhythm.
5. **Content treatments:** show the difference between a primary workspace
   (no nested card for every item), a grouped panel, and supporting inline
   metadata/rows; selected row, attention row, compact catalog item card,
   reservation panel.
6. **Catalog semantic example:** show an item with allergen **declaration**
   separate from **review status** (`Alérgenos declarados: Pescado` vs `Sin
   alérgenos declarados` vs `Información incompleta`; `Revisada` vs `Pendiente
   de revisión` vs `Requiere revisión`). Never visually equate “sin alérgenos
   declarados” with allergen-free.

Keep the board calm, readable, and structured like a design system reference;
do not merge application pages into it.

---

## PROMPT 2 — 00B Shared Shell & Interaction Patterns

Add a desktop 1440 px **shared application shell and interaction-patterns
reference** screen to the same project. Use the seeded DESIGN.md design system
and keep this desktop-only.

1. **Application shell:** full 1440 px frame with the 248 px light navigation
   sidebar on the navigation surface, 64 px top application header, and a
   neutral workspace content area. Show:
   - sidebar brand block (teal `W` mark, Casa Pelícano, Wasistant caption);
   - exact nav order Inicio, Bandeja, Clientes, Catálogo, Conocimiento,
     Asistente, Ayuda, Ajustes; parent labels icon + left-aligned title +
     right chevron;
   - one active flat item (Inicio) with stronger selected surface, left accent,
     teal icon/dark-teal semibold text; plus an alternate inset showing an
     expanded group (Conocimiento with Preguntas active) and parent/child
     hierarchy;
   - top header: toggle, separator, `Inicio` section; right explicit health pill
     `Asistente activo` with green dot + chevron and account menu trigger with
     `CM` avatar, `Carlos Mendoza`, chevron.
2. **Shared configuration lifecycle component:** show `Producción · v3`, `Borrador
   v4 · No publicado`, `Cambios sin guardar`, a compact diff summary example
   (`Cambios del borrador v4 — 2 cambios: Horarios; Políticas`), a publish
   review callout and contextual unsaved-changes bar (visible only when dirty).
   Clearly distinguish saving draft from publishing.
3. **Operational patterns:** a compact MetricCard example, a prioritized
   ActionQueueItem example (title, affected count, reason, destination), a
   SystemHealthPanel example separating assistant/channel/services, a
   ContextualHelpLink example, and a collapsible context-rail toggle pattern.
4. **Page header and filter/toolbar pattern:** page title/description/action
   hierarchy; distinct filter toolbar with single-line horizontally scrollable
   chips or compact filter control; selection-dependent bulk bar.
5. **Density labels:** compact list row, standard panel, comfortable form field
   spacing, with the shared 4 px spacing scale.

Include clear annotations naming reusable components. Do not add fake controls
or mobile frames.

---

## PROMPT 3 — 01 Inicio

Add the redesigned desktop 1440 px **Inicio** screen to the same project using
the shared shell/design system. Sidebar Inicio active; topbar shows `Inicio`.
Keep everything grounded in the mock dataset; no charts or invented metrics.

Structure as an **operational command center**, not equal-weight KPI cards:

- **Page header:** title `Inicio`, description `Hola, Carlos Mendoza · Estado
  actual de tu asistente y accesos rápidos.` Actions: primary `✦ Probar
  asistente`, secondary/outline `Actualizar resumen`. Show subtle freshness
  context `Actualizado hace 2 min · Último evento: hoy, 09:42`.
- **Prioritized attention / action queue** gets strongest visual emphasis at
  top: panel `Requiere tu atención` with actionable rows ordered by priority:
  1. `Atiende conversaciones que esperan a una persona` — 1 conversation
     (Sophia Miller waiting 12 min), amber attention indicator, direct
     destination action `Abrir Bandeja`.
  2. `Revisa la solicitud de reserva por confirmar` — 1 pending (Ana López),
     action `Revisar solicitud`.
  3. `Mejora tu conocimiento` — 2 preguntas sin respuesta · 2 borradores, action
     `Abrir Conocimiento`.
  Each row shows affected count, concise reason, priority/urgency treatment and
  destination; if there were no actions show a compact positive state, but this
  mock has active items.
- **Compact operational summary:** a grouped panel of compact metric tiles
  divided into three clear categories:
  - Actividad operativa: Conversaciones abiertas 4 (2 con asistente · 1 con
    atención humana), Clientes nuevos 3;
  - Acciones pendientes: Handoffs activos 1 (links Requieren atención /
    Conmigo), Reservas por confirmar 1, Mejora de conocimiento 2 sin respuesta
    (30 días) / 2 borradores;
  - Contexto del sistema: Fallos registrados (histórico) 0.
  Keep cards/tiles compact with concise labels; avoid long explanatory
  paragraphs competing with numbers.
- **Assistant health panel** separate but secondary to the action queue:
  show explicit operational state `Asistente activo` (not ambiguous `Activo`),
  separate rows for `Canal de WhatsApp: Activo`, `Última respuesta correcta:
  hoy, 09:42`, `Errores recientes: Sin fallos recientes`, plus a clear link to
  `Ver estado del servicio`; include `Versión publicada: v3` (authoritative
  state, not recalculated).
- Layout hierarchy: action queue is visually dominant, operational summary and
  health support it; use grouped panels/dividers with restrained card use, not
  seven equal glossy cards. No fake confirmation actions on Inicio.

---

## PROMPT 4 — 02 Bandeja

Add the redesigned desktop 1440 px **Bandeja** screen to the same project using
the shared shell/design system. Sidebar Bandeja active; topbar `Bandeja`.

Full-height **three-column operational workspace** below the topbar: no
PageLayout header, no exterior padding/max-width, no page scroll; each column
scrolls independently with distinct surfaces.

1. **Left conversation list rail** (constrained ~320–336 px, subtle surface):
   header `Conversaciones` with count `5 abiertas`; filter row kept on one line
   with compact horizontally scrollable chips (`Todas` active, `Asistente`,
     `Atención`, `Conmigo`); search input `Buscar conversaciones…` below;
   conversation rows are clean list rows, not cards. Fixed hierarchy: name →
   latest message preview → operational metadata (time, language, owner).
   Selected conversation has stronger selected surface + teal left accent +
   semibold name. Attention conversation Sophia Miller sits at top with amber
   tinted/attention row treatment, clear `Espera atención` status and `12 min`
   visible; other rows Ana López (selected), Roberto Martínez, Elena Gómez
   (indigo human-owned), Mark Davis (EN). Entire row is visually clickable.
2. **Dominant conversation workspace** (fluid center, white content surface):
   header with contact `Ana López`, phone `+52 662 555 0142`, ownership inline
   indicator `Asistente` (teal), and right actions secondary `Contexto` +
   primary/outline `Tomar conversación`. Make ownership/takeover a clear
   operational transition: show a compact embedded **ownership banner** near the
   header or above the composer with `El asistente responde automáticamente` /
   `Toma la conversación para responder. El asistente no responderá mientras
   tanto.` and clear action state. Message stream uses sender alignment, sender
   identity + timestamp, compact grouping to reduce excessive gaps: customer
   messages left on white/neutral surface with border, assistant messages right
   with teal `✦` and AI soft surface; do not rely on pale color alone.
   Assistant-captured structured data must NOT look like a chat bubble: render a
   dedicated **Solicitud capturada** component inside the thread with header,
   status banner `Solicitud recibida, no confirmada`, fields Intención Reserva,
   Fecha Viernes 20, Hora 20:30, Personas 4, and a read-only/clearly separate
   treatment. Composer anchored at bottom with disabled/read-only state while
   assistant owns conversation; no fake send action.
3. **Context rail** (~320–344 px, subtle surface, collapsible with visible
   collapse control; state to be preserved during navigation): split into three
   clearly separated sections using headings/dividers/panels rather than generic
   repeated cards:
   - **Contacto:** Nombre Ana López, Teléfono, Último mensaje, Conversación
     desde.
   - **Cliente:** lifecycle select `Nuevo`, link `Ver clientes`; clearly label
     this as customer lifecycle/relationship.
   - **Intención actual:** captured reservation summary (Reserva, Viernes 20,
     20:30, 4 personas) with `Solicitud recibida, no confirmada` status and a
     real link/action to review the customer/request in Clientes; do not add a
     fake `Abrir conversación` link.

Use stronger selected/attention treatments, controlled toolbar, dominant center
column and clear ownership state; no mobile frames.

---

## PROMPT 5 — 03 Clientes

Add the redesigned desktop 1440 px **Clientes** screen to the same project using
the shared shell/design system. Sidebar Clientes active; topbar `Clientes`.

Full-height **master-detail** workspace below the topbar: no PageLayout header,
no exterior padding/max-width, no page scroll; two panels scroll independently
with distinct surfaces.

1. **List panel** (~440–480 px, subtle surface, right border): header
   `Clientes` + count `5 clientes`; view segmented control `Lista` active /
   `Tablero`; distinct filter toolbar with search `Buscar clientes` and compact
   filters (status, completeness, reset when active). Organize list by
   **operational priority** rather than hiding states under a single grouping:
   sections/groupings such as `Requieren atención`, `Pendientes de confirmar`,
   `Confirmadas`, `Cerradas` (concise, scannable), while data completeness is
   an independent filter/indicator. Each row is an operational list row, not a
   card: customer name, phone, date/time/intent, separate indicators for:
   completeness (`Completa` / `Incompleta` with `Faltan datos` warning where
   applicable), customer lifecycle (`Nuevo`, `Contactado`, `Convertido`), and
   request status (`Por confirmar`, `Confirmada`, `En seguimiento`, `Consulta
   general`/`Cambio de reserva`). Mock rows: Ana López (Completa · Nuevo · Por
   confirmar, selected), Tom Becker (Completa · Convertido · Confirmada), Lucía
   Ramírez (Completa · Contactado · En seguimiento), Elena Gómez (Incompleta ·
   Contactado · Cambio de reserva / atención humana), Mark Davis (Incompleta ·
   Nuevo · Consulta general de estacionamiento). Selected row uses stronger
   selected surface + teal left accent.
2. **Detail panel** (fluid right, white content surface): `Volver a clientes`
   link; header Ana López + phone + separate lifecycle select `Nuevo` and
   request status `Por confirmar`; make the **reservation the primary object**:
   a major panel `Reserva` with status banner `Solicitud recibida, no
   confirmada`, prominent Fecha `Viernes 20`, Hora `20:30`, Personas `4`, Área
   `Terraza`, Notas `Cumpleaños, mesa junto al patio`; action hierarchy:
   primary `Confirmar`, secondary `Proponer otra hora`, tertiary/quiet
   destructive-style `Sin lugar`; show `2 cambios registrados` as an inline
   history link/section. Below, a compact **Conversación** summary panel with
   sender identity/date/time and a clear action to open the full conversation
   in Bandeja; do not duplicate the full Inbox thread here.

Emphasize the reservation object and action hierarchy; no mixed status
taxonomy in one badge; no fake tabs.

---

## PROMPT 6 — 04 Catálogo · Cuadrícula

Add the redesigned desktop 1440 px **Catálogo** grid screen to the same project
using the shared shell/design system. Sidebar Catálogo active; topbar `Catálogo`.

Standard workspace page with clear three-level toolbar hierarchy:

1. **Page identity/actions:** title `Catálogo`, description `Administra los
   elementos de tu catálogo. El asistente solo usa lo que esté disponible.`
   Right actions: outline/secondary `Actualizar`, outline/secondary `Importar
   CSV`, primary `Agregar elemento`. Add approved view switch control
   `Cuadrícula` active / `Lista` (real view switch, compact segmented control).
2. **Search/filter toolbar** as its own subtle surface panel: search `Buscar en
   el catálogo`, category select `Todas las categorías`, availability select
   `Todos`, result count `Mostrando 7 de 7 elementos`; keep controls aligned and
   distinct from content.
3. **Selection-dependent bulk bar** visible only because one item is selected:
   `1 seleccionado`, `Seleccionar visibles`, `Limpiar selección`, secondary
   `Marcar no disponibles`, primary/outline `Marcar disponibles`; integrate it
   as a contextual toolbar, not a competing primary action.

Item cards in a denser 3-column grid (use available width well, not sparse huge
cards). Make **item name and price dominant**, category as small overline/caption,
availability as clear semantic status, dietary tags subdued metadata, and
allergen information treated specially with **two independent lines**:
- declaration: `Sin alérgenos declarados`, `Alérgenos declarados: Pescado`,
  `Declaración incompleta`;
- review status: `Revisada` (success) vs `Pendiente de revisión` /
  `Requiere revisión` (warning/critical callout). Never show “Sin alérgenos”
  as a safe synonym for no declaration.

Mock 7 items: Guacamole tradicional (Entradas, $180 MXN, Disponible, vegano, sin
gluten, sin alérgenos declarados, Revisada); Tacos de pescado ($240,
Disponible, Pescado, Revisada); Enchiladas de pollo ($220, Disponible, Lácteos,
Revisada); Pasta Alfredo ($210, Disponible, Declaración incompleta, Pendiente
de revisión, selected with stronger selected border/background/check); Flan de
vainilla ($110, Disponible, Lácteos/Huevo, Revisada); Agua de horchata ($65,
Disponible, sin alérgenos declarados, Revisada); Menú infantil ($150, No
disponible, Lácteos, Revisada). Use checkboxes as selection controls, not tiny
ambiguous circles; selected state visible without relying only on checkmark.
No create/edit form or import panel in this main screen.

---

## PROMPT 7 — 04b Catálogo · Lista

Add the desktop 1440 px **Catálogo · Lista** view screen to the same project as
the approved list presentation of the Catálogo workspace. Preserve the
Catálogo shell/topbar context and the same page header, actions, search/filter
toolbar, and selection bulk bar from the grid screen.

Switch control shows `Lista` active / `Cuadrícula` inactive. Render a dense,
scannable operational table/list (not cards) with row selection checkboxes,
clear column headers and generous enough row height for reading:

- Columns: selection checkbox; Elemento (name + category overline/dietary tags);
  Precio (`$180 MXN` etc.); Disponibilidad; Declaración de alérgenos; Revisión
  de alérgenos; actions/menu (`Editar`, more).
- Use the same 7 mock items and exact data from the grid prompt. Keep the two
  allergen columns separate (`Sin alérgenos declarados` / `Pescado` / `Lácteos`
  / `Declaración incompleta` vs `Revisada` / `Pendiente de revisión`). Pasta
  Alfredo has `Declaración incompleta` + `Pendiente de revisión` warning
  treatment; Menú infantil shows `No disponible` neutral status.
- One row (Pasta Alfredo) selected with stronger selected surface + left accent
  and checkbox; bulk bar shows `1 seleccionado` and the same bulk actions.
- Use subtle row dividers, zebra/surface grouping only if it improves scanning,
  right-aligned prices, semantic availability/review badges. No sparse whitespace
  or card repetition; no mobile frames.

---

## PROMPT 8 — 05 Conocimiento · Preguntas

Add the redesigned desktop 1440 px **Conocimiento · Preguntas** screen to the
same project using the shared shell/design system. Sidebar Conocimiento expanded
with Preguntas active; submenu Traducciones ES/EN, Por enseñar, Información y
políticas inactive. Topbar `Conocimiento`.

No internal tab bar. Heading is **Preguntas**; description `El asistente solo
responde con preguntas publicadas.`

Use a **master-detail knowledge workspace** (standard workspace padding/max
width, or full-height two-panel inside content area) with clear browse vs edit
modes:

1. **Left question list** (~360–400 px, subtle surface): header `Preguntas` with
   count `6 preguntas` and primary `Nueva pregunta` action (opens a distinct
   create mode in the right detail panel; do not keep the creation form
   permanently mixed into browsing). Compact search/filter toolbar (`Buscar
   pregunta, respuesta o categoría`, status `Activas`, language `Todos los
   idiomas`, category `Todas las categorías`, count). Question list rows, not
   cards: dominant question title, one/two-line answer preview (clamped),
   metadata row (category, language versions `ES/EN` or `Solo ES`, updated),
   separate publication status (`Publicada` green, `Borrador` amber, `Archivada`
   neutral) and translation completeness (`Falta traducción (EN)` amber) where
   relevant; contextual row actions only for selected/hover (`Editar`,
   `Publicar` for drafts, `Archivar`). Selected question (e.g. Horario) uses
   stronger selected surface + teal left accent. Mock rows: Horario (Publicada,
   ES/EN), Ubicación (Publicada, ES/EN), Cómo reservar (Publicada, ES/EN),
   Métodos de pago (Publicada, ES/EN), Mascotas (Borrador, ES/EN), ¿Tienen
   estacionamiento? (Borrador, Solo ES, Falta traducción (EN)).
2. **Right detail/editor panel** (white content surface): title `Editar
   pregunta` (selected Horario) with help tip `Personalidad y respuestas`-style
   help link to relevant Help article; content fields grouped as **Contenido**
   (Categoría, Pregunta, Respuesta aprobada, Spanish), **Versiones de idioma**
   (ES published, EN published; link/button to manage ES/EN translation pair —
   no internal tabs, treat as language versions of one entry), **Validación**
   (structured duplicate warning card with existing question summary and
   actions `Inspeccionar existente`, `Seguir editando`, `Guardar de todos
   modos` if shown; show subtle validation readiness) and **Publicación**
   (status Published/Borrador, version metadata, actions `Guardar borrador` and
   `Publicar`). Integrate a read-only **Vista previa de la respuesta** panel
   within/adjacent to the editor with plain text and note `Vista de solo
   lectura`; clearly mark draft/published presentation. Do not separate preview
   as an unrelated card far below the form. No fake tabs, no mobile frames.

---

## PROMPT 9 — 06 Asistente · Personalidad

Add the redesigned desktop 1440 px **Asistente · Personalidad** screen to the
same project using the shared shell/design system. Sidebar Asistente expanded
with Personalidad active; Reservas, Atención humana, Si no sabe inactive.
Topbar `Asistente`.

No internal tabs. Heading is **Personalidad**. Focus this screen on
**personality and communication**, not capability toggles or unrelated settings:
description `Define cómo se comunica tu asistente con los clientes.`

- Shared **configuration lifecycle header** near the page header: production
  `Producción · v3`, draft `Borrador v4 · No publicado`, unsaved `Cambios sin
  guardar` in amber; concise note `Los cambios guardados en borrador no afectan
  la versión publicada (v3) hasta que publiques.` Primary header action
  secondary/outline `✦ Probar borrador v4` with a visible hint `Las pruebas usan
  el borrador guardado v4, no la versión publicada.` (no fake test dialog in
  this mock).
- Contextual help link `Personalidad y respuestas` in a compact inline help
  row/card near the top, link `Ver guía de ayuda`.
- Main form as grouped sections/panels using real editable controls:
  - **Comportamiento general** (personality/communication behavior): proper
    switches/toggles with explicit labels, descriptions and on/off state for
    `El asistente responde mensajes` (on) and `Respuestas automáticas` (on).
  - **Estilo de comunicación:** Tono select `Amigable` with description
    `Cercano y cálido, acorde a la hospitalidad de Casa Pelícano.`; Largo
    máximo de respuesta numeric input `600` with helper `Rango permitido:
    100–4000 caracteres.`
  - **Vista previa de estilo** compact read-only example of a warm friendly
    Spanish response, clearly labelled as illustrative; not a live conversation.
  - Do not put capability checkboxes (FAQ/customer capture/handoff) in this
    screen; note/links can point to their owning domains (Reservas, Atención
    humana, Conocimiento) without fake toggles.
- Bottom action bar inside the workspace: contextual unsaved bar with
  secondary `Guardar borrador` and primary `Publicar` (or `Publicar v4`), clear
  action hierarchy; if dirty, show `Cambios sin guardar`. No fake integrations
  or mobile frames.

---

## PROMPT 10 — 07 Ayuda · Centro de ayuda

Add the redesigned desktop 1440 px **Ayuda** Help Center home screen to the same
project using the shared shell/design system. Sidebar Ayuda active; topbar
`Ayuda`.

This is a documentation/learning workspace, not a data-management page. Standard
workspace page padding/max width; title `Ayuda`, description `Encuentra
instrucciones para configurar y operar tu asistente.`

- **Prominent help search** directly below/within page header: labeled search
  field `¿Qué necesitas hacer?` with placeholder `Buscar guías, tareas o
  configuración…` and clear search affordance/icon; no fake results list unless
  shown as an example—keep it a clear real search control design.
- **Grouped category navigation/content** using the audit categories:
  1. Primeros pasos
  2. Conocimiento y respuestas
  3. Comportamiento del asistente
  4. Operación y atención humana
  5. WhatsApp e integraciones
  6. Cuenta y administración
  7. Validación y resolución de problemas
  Use varied editorial layout rather than four identical large cards: e.g. a
  featured `Primeros pasos` card/panel plus compact category cards/rows with
  short descriptions and selected/current topic emphasis.
- **Recommended guides** list with direct task titles and links: `Puesta en
  marcha`, `Configurar conocimiento y traducciones`, `Probar el asistente`,
  `Atención humana`, `Ajustes y publicación`. Show brief descriptions and clear
  affordances; no dead controls.
- **Direct product links** connect help to real routes: `Ir a Puesta en marcha`,
  `Abrir Conocimiento`, `Abrir Asistente`, `Abrir Ajustes`; show how
  contextual help links work from guides to configuration areas.
- Retain footer disclaimer `Estas guías explican cómo usar el panel. No
  sustituyen los documentos legales ni abren soporte en vivo.` Keep visual
  hierarchy calm and readable; no fake live chat, no mobile frames.

---

## PROMPT 11 — 07b Ayuda · Artículo

Add the desktop 1440 px **Ayuda · Artículo** screen to the same project using
the shared shell/design system. Sidebar Ayuda active; topbar `Ayuda`. This is the
documentation article reading layout for the guide `Puesta en marcha`.

Layout as a structured reading workspace with three clear zones inside standard
workspace page padding:

- **Left category navigation** (subtle surface, sticky): grouped Help categories
  from the Help Center home above; current category `Primeros pasos` active with
  stronger selected surface + left accent; other categories listed compactly and
  internally scrollable if needed. Search field `Buscar en Ayuda…` at top.
- **Main article column** (comfortable reading width, white content surface):
  breadcrumb `Ayuda › Primeros pasos › Puesta en marcha`; title `Puesta en
  marcha`; metadata row `Actualizado 30 dic 2026 · 4 min de lectura`; concise
  introduction; numbered step-by-step sections for completing business details,
  schedules/policies, knowledge, behavior and testing, then reviewing the
  summary, connecting WhatsApp manually/concierge and publishing. Use clear
  headings, checkable/skimmable steps, short paragraphs, inline read-only
  callout for important truthfulness (publication vs connection, draft vs
  published), and a primary contextual product action `Ir a Puesta en marcha`
  with secondary `Abrir Ajustes`.
- **Right article outline / related panel** (compact, optional sticky):
  `En esta guía` anchor list (1. Tu negocio, 2. Horarios y reglas, 3.
  Conocimiento, 4. Comportamiento, 5. Prueba y publica) with current section
  indicator; `Guías relacionadas` links with arrow affordances: `Configurar
  conocimiento y traducciones`, `Probar el asistente`, `Atención humana`,
  `Ajustes y publicación`.
- Footer disclaimer retained: `Estas guías explican cómo usar el panel. No
  sustituyen los documentos legales ni abren soporte en vivo.` Keep typography
  generous and readable, links clearly interactive, no fake controls, no
  mobile frames.

---

## PROMPT 12 — 08 Ajustes · Sistema

Add the redesigned desktop 1440 px **Ajustes · Sistema** screen to the same
project using the shared shell/design system. Sidebar Ajustes expanded with
Sistema active and Contenido legal inactive; topbar `Ajustes`.

No `SettingsTabsNav`/in-page tab bar. Heading is **Sistema**; description
`Administra tu negocio, la conexión de WhatsApp, avisos, integraciones y tu
cuenta.`

- **Shared configuration lifecycle header** near page header: `Producción · v3`
  (green), `Borrador v4 · No publicado` (amber), `Cambios sin guardar` (amber);
  primary header action `Revisar y publicar` (publication requires review, not
  an immediate unexplained production change). Show freshness/ownership context
  concisely.
- **Concrete draft diff summary** as a clear panel/callout rather than vague
  tags: title `Cambios del borrador v4` with `2 cambios`, rows such as
  `Horarios · 2 cambios — Apertura de martes a domingo` and `Políticas de
  reserva actualizada`; action `Revisar cambios →`. Make clear these are saved
  draft changes, distinct from unsaved editor changes.
- **Grouped local settings navigation** (sticky inside page, grouped labels):
  - Negocio: `Negocio` active, `Cuenta`;
  - Canales y comunicación: `WhatsApp`, `Avisos`, `Integraciones`;
  - Sistema: `Estado del servicio`, `Avanzado`.
- **Main configuration stack** (white panels with section dividers, grouped by
  responsibility):
  - **Identidad:** Nombre del negocio `Casa Pelícano`, Tipo de negocio
    `Restaurante`, with package helper link `Ver detalles del paquete` if real.
  - **Localización:** Zona horaria `America/Hermosillo` with helper `La zona
    horaria publicada controla las fechas y horas visibles en el panel.`;
    Idiomas disponibles `Español` + `English`; Idioma por defecto `Español`;
    Moneda `MXN`.
  - **Retención de datos:** Días de retención `90` with explicit implication
    copy: retention governs how long messages and events are kept before
    cleanup (7–3650 days).
  - **Integración de WhatsApp** as a distinct integration status panel, not just
    another form field: status `Canal activo` with green/teal indicator, number
    `+52 662 555 0100`, `Último evento correcto: hoy, 09:41`, `Salud del canal:
    sin incidentes`, `Último error: ninguno`, and action `Ver estado del
    servicio` (real route). Clarify connection is managed with Wasistant
    support/concierge; never simulate connecting. Include expanded healthy state
    visuals and note how degraded/disconnected states would appear (without
    fake controls).
- **Contextual bottom unsaved bar** (visible because dirty): status `Cambios sin
  guardar · 3 ajustes`, secondary `Descartar`, secondary/outline `Guardar
  borrador`. Do not duplicate `Publicar` in the bar; header keeps the review/
  publish action. Preserve accessible form labels, helper/error readiness,
  clear section spacing and restrained card usage. No fake tabs, no mobile
  frames.
