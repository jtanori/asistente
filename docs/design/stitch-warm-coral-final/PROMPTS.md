# Wasistant Warm Coral Hospitality (Frozen) — Stitch prompts (1–12)

> Source for the `warm-coral-final` prompt set. One prompt = one desktop
> 1440 px screen in the project seeded with
> `docs/design/stitch-warm-coral-final/DESIGN.md` + `tailwind.config.js`.
> Frozen default rail: Warm Sand. Soft Charcoal is only a documented future
> High-Contrast/Ops Mode option. Use project DESIGN.md semantic tokens; do not
> add raw hex values, font names or arbitrary radius utilities to prompts.
> Keep mock data/layout consistent with the approved v2 content.

---

## PROMPT 1 — 00A Design System Foundations

Add a desktop 1440 px **design-system foundations board** to this Canvas project
using the frozen Warm Coral Hospitality `DESIGN.md` (Warm Sand default rail,
Plus Jakarta Sans, compact ACME radii). Spanish UI labels with small English
component annotations are fine; this is a reference board, not an app screen.

Show clearly grouped specimens:

1. **Unified brand ramp:** one coral/terracotta family for primary actions and
   active indicators — Brand Solid (CTA), hover, pressed, Brand Soft Fill, Brand
   Soft Border, focus ring, white on-brand text; note that brand coral is never
   an error/destructive color.
2. **Three-surface hierarchy:** Warm Sand default rail (with a small labeled
   future-mode-only inset of Soft Charcoal), warm paper canvas, crisp white
   elevated cards/panels with hairline borders, subtle inset panel, hover
   surface, hairline/strong/rail border tokens. Show that surfaces separate via
   tonal contrast + 1 px borders, not shadows everywhere.
3. **Typography & icons:** Plus Jakarta Sans Display, Heading 1, Heading 2,
   Heading 3, Body, Secondary, Caption, Overline with Spanish examples; readable
   micro-captions at overview zoom (do not use tiny low-contrast labels).
4. **Operational vs configuration status families:**
   - operational badges: Disponible/No disponible, Publicada/Borrador/Archivada,
     ES/EN, Solo ES, Falta traducción (EN);
   - attention callouts: `Requiere atención`, `Solicitud recibida, no
     confirmada`, `Faltan datos`, `Alérgenos sin revisar`;
   - **severe allergy danger signal**: compact Danger soft badge `Alergia grave`
     with 3 px Danger left stripe, paired carefully with Warning `Espera
     atención`, calm row background;
   - inline ownership indicators: `Asistente` uses an **Info blue/slate dot**
     (not coral or success green), `Espera atención` Warning, `La atiende una
     persona` Human indigo; header health `Asistente activo` uses Success green;
   - configuration lifecycle: Producción v3, Borrador v4 No publicado, Cambios
     sin guardar, error de publicación; separate from operational status;
   - system health separated by assistant/channel/services.
5. **Buttons & form controls:** primary/secondary/outline/ghost/destructive,
   hover/focus-visible/disabled/loading; text input, select, textarea, switch,
   checkbox with focus, helper and error states. One primary action per area.
6. **Cards vs panels/rows:** primary workspace without nested cards, grouped
   panel, flat grouped summary rows using spacing + single dividers (no
   card-inside-card borders), selected row with Brand Soft Fill + 3 px Brand
   Solid left indicator, attention row with one accent.
7. **Catalog allergen semantics:** separate allergen declaration (`Alérgenos
   declarados: Pescado`, `Sin alérgenos declarados`, `Declaración
   incompleta`) from review status (`Revisada`, `Pendiente de revisión`);
   note “sin alérgenos declarados” is not allergen-free.

No mobile frames, no raw hex overrides; use the project DESIGN.md tokens.

---

## PROMPT 2 — 00B Shared Shell & Interaction Patterns

Add a desktop 1440 px **shared shell and interaction-patterns reference** screen
using the frozen Warm Coral Hospitality DESIGN.md and Warm Sand default rail.

1. **Shell frame:** 248 px Warm Sand sidebar + 64 px white sticky top header +
   warm paper workspace content. Sidebar brand block (Brand Solid `W` mark,
   Casa Pelícano, Wasistant caption); exact nav order Inicio, Bandeja, Clientes,
   Catálogo, Conocimiento, Asistente, Ayuda, Ajustes; parent items icon +
   left-aligned label + chevron; active flat item Inicio with Brand Soft Fill,
   3 px Brand Solid left indicator, primary text semibold; inset showing
   Conocimiento expanded with Preguntas active and stronger parent/child
   hierarchy; clear group separators. Small labeled note/inset that Soft
   Charcoal is reserved for a future High-Contrast / Ops Mode toggle, not default.
2. **Refined white header:** three distinct regions — sidebar toggle/separator +
   prominent current page title (`Inicio`) with stronger hierarchy; right
   semantic health pill `Asistente activo` (Success dot/text; alternatives
   Requiere atención / Sin conexión) and clearly defined account control with
   border/hover/focus, `CM` avatar, `Carlos Mendoza`, chevron. No decorative
   dividers/search/bell/language switcher/shortcut hints.
3. **Configuration lifecycle:** `Producción · v3`, `Borrador v4 · No
   publicado`, `Cambios sin guardar`, a concrete VersionDiffSummary example
   (Horarios: 2 cambios; Políticas de reserva actualizada), PublishReviewPanel
   note (tests use saved draft v4, never mutate production) and contextual
   UnsavedChangesBar visible only when dirty. Saving draft is distinct from
   publishing.
4. **Operational patterns:** compact MetricCard; prioritized ActionQueueItem
   with count/reason/destination; SystemHealthPanel separating assistant,
   WhatsApp channel and services; ContextualHelpLink pointing to a specific
   guide; collapsible ContextRail toggle pattern.
5. **Page header/filter/bulk patterns:** page title/description/action
   hierarchy; filter toolbar with compact single-line chips that fit with no
   clipped label (or clean scroll with no half-cut chip) including `Todas`,
   `Asistente`, `Atención`, `Conmigo`; selection-dependent bulk bar.
6. **Density & contrast guardrails:** comfortable/standard/compact spacing
   samples; readable minimum text contrast; visible focus ring; calm attention
   row examples; no fake controls or mobile frames.

---

## PROMPT 3 — 01 Inicio

Add a desktop 1440 px **Inicio** screen to this Canvas project using the frozen
Warm Coral Hospitality DESIGN.md. Use the **Warm Sand rail** as the default sidebar.

- **Shell:** 248 px Warm Sand sidebar with brand block (Brand Solid rounded `W`
  mark with white `W`, **Casa Pelícano** primary text, **Wasistant** secondary
  caption), exact nav order Inicio, Bandeja, Clientes, Catálogo, Conocimiento,
  Asistente, Ayuda, Ajustes; parent items icon + left-aligned label + chevron;
  only active **Inicio** has Brand Soft Fill background + 3 px Brand Solid left
  indicator + primary text semibold; inactive items transparent with Secondary
  text/icons. No item looks like a button unless active. Clear group separators
  using rail divider.
- **Header:** white 64 px sticky header with bottom Hairline border. Left:
  sidebar toggle + separator + prominent page title `Inicio` in stronger
  semibold hierarchy; right: explicit semantic health pill `Asistente activo`
  with Success dot/text on success soft fill, and a clearly defined white
  account control with border/hover/focus, `CM` avatar, `Carlos Mendoza`,
  chevron. Health and account are visually distinct groups.
- **Page header/content:** greeting `Hola, Carlos Mendoza · Estado actual de tu
  asistente y accesos rápidos.`, freshness `Actualizado hace 2 min · Último
  evento: hoy, 09:42`, actions secondary outline `Actualizar resumen` and
  primary Brand Solid `✦ Probar asistente` with white text. Avoid duplicate
  noisy controls; keep content hierarchy tight.
- **Prioritized attention queue** (`Requiere tu atención`, `3 acciones
  pendientes`) is the dominant panel. Use **one accent per row**, not full
  flooded row backgrounds with multiple competing pills/borders:
  1. Calm row with a **3 px Danger left stripe** and compact **Danger soft badge `Alergia grave`** paired with compact Warning `Espera atención` badge (one stripe only, no flooded background): `1 conversación · Esperando 12 min`, `Atiende conversaciones que esperan a una persona`, Sophia Miller (+1 415 555 0137, EN) severe peanut allergy question waiting for human, primary Brand Solid action `Abrir Bandeja` with white text.
  2. `Solicitud recibida, no confirmada · 1 pendiente`, `Revisa la solicitud de
     reserva por confirmar`, Ana López Viernes 20 at 20:30 for 4 people,
     secondary/outline action `Revisar solicitud`.
  3. `2 preguntas sin respuesta · 2 borradores`, `Mejora tu conocimiento`,
     secondary/outline `Abrir Conocimiento`.
- **Operational summary** (`Resumen operativo`, Casa Pelícano): use a **flat
  grouped layout with spacing and single dividers — no nested bordered cards
  inside bordered groups**. Groups:
  - Actividad operativa: Conversaciones abiertas 4 (2 con asistente · 1 con
    atención humana), Clientes nuevos 3.
  - Acciones pendientes: Handoffs activos 1 (links Requieren atención ·
    Conmigo), Reservas por confirmar 1 (Ana López · Viernes 20), Mejora de
    conocimiento 2 / 2 (2 sin respuesta 30 días · 2 borradores).
  - Contexto del sistema: Fallos registrados (histórico) 0.
  Use stronger typographic metric scale, clear grouping, no card-inside-card
  noise.
- **Balanced 12-column layout:** action queue full-width dominant. Below, align
  the left operational summary and right **Estado del asistente** panel in a
  balanced grid so there is no large L-shaped empty void beneath the health
  panel. Assistant health is secondary, concise, aligned in height/rhythm with
  the summary: `Asistente activo` state, `Canal de WhatsApp: Activo`, `Última
  respuesta correcta: hoy, 09:42`, `Errores recientes: Sin fallos recientes`,
  `Versión publicada: v3`, link `Ver estado del servicio`.
- Keep Plus Jakarta Sans, compact radii, restrained elevation, visible hairline
  borders, no charts/fake controls/mobile frames.

---

## PROMPT 4 — 02 Bandeja

Add a desktop 1440 px **Bandeja** screen to the same project using the frozen
Warm Coral Hospitality DESIGN.md and the **Warm Sand default rail** sidebar. This is the high-density validation screen: preserve the three-column full-height operational layout, applying the unified brand ramp, three-surface rule and final polish fixes.

- **Shell:** Warm Sand 248 px sidebar (Bandeja active with Brand Soft Fill + 3 px
  Brand Solid indicator, primary text semibold; inactive Secondary text/icons),
  white 64 px sticky header with `Bandeja` title, semantic `Asistente activo`
  pill, defined account control. No page header or exterior padding; full-height
  viewport layout below header with no page scroll and independent scroll in
  each column.
- **Three surfaces:** conversation list rail = Warm Sand or subtle inset with
  hairline/strong column divider; conversation workspace = crisp White; context
  rail = Subtle Inset Panel `inset` with 1 px border; active selected
  conversation row = Brand Soft Fill + 3 px Brand Solid left indicator; avoid
  competing borders/pills.
- **Conversation list rail (~328 px):** title `Conversaciones` + `5 abiertas`;
  compact single-line filter chips where **all four labels (`Todas` active with Brand Soft Fill/primary text, `Asistente`, `Atención`, `Conmigo`) fit fully visible with no clipping** by using tighter horizontal padding/gap (or a clean horizontal scroll with no half-cut chip); search `Buscar conversaciones…`; list rows not cards:
  - Sophia Miller (severe allergy attention row): calm white/inset row with a **3 px Danger left stripe** and compact **Danger soft badge `Alergia grave`** paired with compact Warning `Espera atención` badge (one stripe only, not flooded yellow); `12 min`, EN, severe peanut allergy preview; keep row background calm.
  - Ana López selected (Brand Soft Fill + Brand Solid left indicator), preview reservation request, owner `Asistente` with **Info blue/slate dot** (never coral/green).
  - Roberto Martínez and Mark Davis: owner `Asistente` with Info blue/slate dot (not coral/green); Elena Gómez: `La atiende una persona` with Human indigo dot/soft indicator.
- **Conversation workspace (dominant, white):** header Ana López,
  `+52 662 555 0142`, `Asistente` ownership with **Info blue/slate dot** (not coral/green); actions secondary
  `Contexto` and primary Brand Solid `Tomar conversación`. Clear ownership
  transition banner using subtle brand/soft or inset styling (not saturated
  warning): `El asistente responde automáticamente. Toma la conversación para
  responder. El asistente no responderá mientras tanto.` Messages: customer
  bubbles White + Strong Border; assistant bubbles Brand Soft Fill with primary
  text and `✦`; compact sender/time captions; grouped spacing. Dedicated
  `Solicitud capturada` structured block distinct from message bubbles:
  `Solicitud recibida, no confirmada` Warning soft text/badge, fields Intención
  Reserva, Fecha Viernes 20, Hora 20:30, Personas 4. Read-only composer anchored
  at bottom with clear disabled styling.
- **Context rail (~336 px, Subtle Inset Panel):** collapsible header `Contexto`
  + `Ocultar`; sections separated by single dividers, not nested bordered cards:
  Contacto (Nombre, Teléfono, Último mensaje, Conversación desde); Cliente ·
  relación y ciclo (lifecycle select `Nuevo`, link `Ver clientes`); Intención
  actual (Reserva, Viernes 20, Hora 20:30, Personas 4, `Solicitud recibida, no
  confirmada` Warning soft callout, action `Revisar solicitud en Clientes`).
  No fake `Abrir conversación` link.
- Keep the top header `Asistente activo` Success green distinct from the Info-blue assistant-ownership dots in the list/thread. Validate contrast/scannability at 1440×1000; no mobile frames.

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
   selected surface + Brand Soft Fill + Brand Solid left indicator.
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
   idiomas`, category `Todas las categorías`, count). Put the three selects in a
   clean two-row layout inside the ~336 px list panel (for example Estado +
   Idioma side by side on row 1 and Categoría full width on row 2) so every
   option label is fully readable without truncation. Question list rows, not
   cards: dominant question title, one/two-line answer preview (clamped),
   metadata row (category, language versions `ES/EN` or `Solo ES`, updated),
   separate publication status (`Publicada` green, `Borrador` amber, `Archivada`
   neutral) and translation completeness (`Falta traducción (EN)` amber) where
   relevant; contextual row actions only for selected/hover (`Editar`,
   `Publicar` for drafts, `Archivar`). Selected question (e.g. Horario) uses
   stronger selected surface + Brand Soft Fill + Brand Solid left indicator. Mock rows: Horario (Publicada,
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
    another form field: status `Canal activo` with semantic Success indicator, number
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

---

## PROMPT 13 — 05 Conocimiento · Traducciones ES/EN

Add the desktop 1440 px **Conocimiento · Traducciones ES/EN** screen to this final Warm Coral Hospitality project. Sidebar Conocimiento expanded with Traducciones ES/EN active; topbar Conocimiento. No internal tabs. Heading **Traducciones ES/EN**; description `Agrupa cada pregunta con su versión en inglés y revisa estados de borrador o publicación.`

Use a master-detail knowledge workspace consistent with Preguntas:
- Left pair list (~380px, subtle surface): count `6 pares · 2 con traducción faltante`; filter segmented control `Todos` active / `Solo faltantes`; search; pair rows as list rows (not cards) showing Spanish and English question titles, category, independent language/status indicators (`ES · Publicada`, `EN · Publicada`, `EN · Falta`, `ES · Borrador`), updated date; selected row Horario with Brand Soft Fill + Brand Solid left indicator. Mock pairs: Horario (ES/EN Publicada), Ubicación (ES/EN Publicada), Cómo reservar (ES/EN Publicada), Métodos de pago (ES/EN Publicada), Mascotas (ES/EN Borrador), ¿Tienen estacionamiento? (ES Borrador, EN faltante).
- Right pair editor (white): title `Editar par ES/EN`; help tip link; side-by-side/stacked language sections: Español (ES) and English (EN) with question and answer fields, status badges, translation completeness callout for missing EN; `Guardar borrador ES/EN` secondary and `Aprobar ES/EN` primary actions (approve disabled/explained while translation missing); keep language versions as one entry, not separate unrelated questions; integrate a compact read-only preview of the English pair if useful. Preserve Warm Sand shell, white header, lifecycle/status semantics, no fake controls or mobile frames.

---

## PROMPT 14 — 05 Conocimiento · Por enseñar

Add desktop 1440 px **Conocimiento · Por enseñar** screen. Sidebar Conocimiento expanded with Por enseñar active; topbar Conocimiento; no internal tabs. Heading **Por enseñar**, description `Temas que el asistente no pudo responder con el conocimiento publicado.`

Standard workspace content:
- Header/toolbar with period select `Periodo: 30 días` (7/30/90), language filter `Todos los idiomas`, compact HelpTip `Resolver preguntas sin respuesta`; summary count.
- Grouped unanswered gap list (not cards): Mark Davis parking question `Do you have parking?` with EN badge, `2 veces`, last seen metadata; `¿Tienen mesa para 6?` with ES badge, `1 vez`; each entry shows original question dominant, metadata, and contextual actions `Usar como pregunta`, `Resolver`, `Vincular a pregunta publicada`, `Descartar` — keep actions clearly grouped and not competing with row title. Use semantic status/language badges; no fake.
- Include a compact info callout explaining gaps grouped by language and that resolving/dismissing behavior (dismissed may return if asked again) without adding fake controls. Warm Sand shell and white header; no mobile frames.

---

## PROMPT 15 — 05 Conocimiento · Por enseñar · Descartar dialog

Add desktop 1440 px **Por enseñar — Descartar dialog** state screen: same Por enseñar workspace background under a dark modal scrim, with an AlertDialog centered/sized appropriately:
- Title `Descartar pregunta sin respuesta`; description `Dejará de mostrarse por ahora, pero volverá a aparecer si un cliente hace una pregunta similar después. ¿Quieres descartarla?`; identify the gap question `Do you have parking? · EN · 2 veces`; actions `Cancelar` secondary and `Descartar` primary destructive/danger styling; visible focus ring and clear close affordance.
Keep the background screen faithful to Por enseñar (dimmed); use frozen tokens, no fake extra options/mobile frames.

---

## PROMPT 16 — 05 Conocimiento · Por enseñar · Vincular dialog

Add desktop 1440 px **Por enseñar — Vincular dialog** state screen: Por enseñar workspace dimmed under modal scrim; centered AlertDialog or small dialog:
- Title `Vincular a pregunta publicada`; description `Elige una pregunta publicada que responda a “Do you have parking?”.`
- A searchable single-choice list/radio list of published questions (mock: Horario, Ubicación, Cómo reservar, Métodos de pago), with category/language metadata; one selected state clearly visible; if no compatible questions, show the real empty message `No hay preguntas publicadas compatibles. Publica o crea una primero.` as a designed state (keep dialog with disabled confirm).
- Actions `Cancelar` and `Vincular` primary (disabled until selection); Warm Sand tokens, focus ring, no fake options/mobile frames.

---

## PROMPT 17 — 05 Conocimiento · Información y políticas

Add desktop 1440 px **Conocimiento · Información y políticas** screen. Sidebar Conocimiento expanded with Información y políticas active; topbar Conocimiento; no internal tabs. Heading **Información y políticas**; description `Horarios y políticas se editan solo aquí y alimentan al asistente.`

Standard workspace with grouped form sections:
- Warm/connection note HelpTip; lifecycle/config statuses as appropriate (draft/published).
- **Horarios de servicio:** service blocks for Mar–Dom with day chips, open/close time inputs (13:00–23:00), last seating minutes input (30), holiday closures textarea (one YYYY-MM-DD per line); add/remove block affordance only if real.
- **Políticas:** reservation policy select `Recomendamos reservar`, late arrival tolerance, cancellations, pets, children, dress code, takeout/delivery, parking, accessibility fields with clear labels/helpers; synthetic Casa Pelícano content.
- Sticky/lower action bar with `Guardar borrador` secondary and `Publicar` primary; no internal tabs or fake features. Warm Sand shell, restrained cards/sections with single dividers.

---

## PROMPT 18 — 05 Conocimiento · Preguntas · Nueva pregunta

Add desktop 1440 px **Conocimiento · Preguntas — Nueva pregunta** create mode screen. Sidebar Conocimiento expanded Preguntas active; heading Preguntas. Keep the left saved-questions list visible in browse mode and open the right detail editor in a distinct **Nueva pregunta** create mode (not permanently mixed into browsing).

Right panel: `Nueva pregunta` with form fields Categoría select, Idioma Español, Pregunta input (placeholder `¿Tienen opciones sin gluten?`), Respuesta aprobada textarea; show validation error readiness (e.g., error summary + one field error state with helper) and a read-only `Vista previa de la respuesta` card; buttons `Guardar` primary and `Cancelar` secondary; note `El asistente solo responde con preguntas publicadas.` Left list shows 6 preguntas with selected/available rows; no duplicate warning active unless a small neutral hint; Warm Sand shell, no tabs/mobile frames.

---

## PROMPT 19 — 05 Conocimiento · Preguntas · Conflicto de edición

Add desktop 1440 px **Conocimiento · Preguntas — Conflicto de edición** state. Same Preguntas master-detail workspace with a prominent conflict panel/banner for an item edited by another person:
- Title `Otra persona actualizó esta pregunta`; message `Tu texto local se conserva. Revisa la versión actual y decide cómo continuar antes de guardar.`; current version metadata (date/status/category/language); show current server question/answer and preserved local text/context; actions `Usar revisión actual con mi texto` and `Descartar mi texto y cargar versión actual` — clear hierarchy, no silent overwrite.
Keep left question list and editor context; Warm Sand shell, white header, no tabs/mobile frames.

---

## PROMPT 20 — 05 Conocimiento · Preguntas · Archivadas

Add desktop 1440 px **Conocimiento · Preguntas — Archivadas** state. Same master-detail Preguntas workspace with status filter set to `Archivadas`; show archived question rows (e.g., `¿Tienen menú vegano?` and `¿Aceptan cheques?`) with Archivada neutral badge, category/language/updated metadata, action `Restaurar` with simple loading/disabled indication; info note that restoring returns the question as a draft for review/publication; empty-archived copy available if none. No internal tabs; Warm Sand shell; no fake controls/mobile frames.

---

## PROMPT 21 — 06 Asistente · Reservas

Add desktop 1440 px **Asistente · Reservas** screen. Sidebar Asistente expanded with Reservas active; topbar Asistente; no internal tabs. Heading **Reservas**; description focused on the data the assistant asks for when registering a reservation request.

- Shared lifecycle header: `Producción · v3`, `Borrador v4 · No publicado`, `Cambios sin guardar`; action `✦ Probar borrador v4` with hint tests use saved draft v4; help link `Datos que pide el asistente`.
- Card/group `Datos que pide el asistente`: note recommended by Casa Pelícano package `Nombre, Fecha, Hora, Personas`; field rows/cards for Nombre, Fecha, Hora, Personas, Área, Notas with real editable checkboxes/toggles (Nombre/Fecha/Hora/Personas on; Área/Notas off), `Recomendado` badge where applicable, description/example per field, impact helper `Si lo marcas, el asistente lo pedirá cuando falte; si no, no será obligatorio.`; clarify this does not confirm availability/requests and links to Clientes.
- Bottom action bar `Guardar borrador` / `Publicar v4`; Warm Sand shell, white header, no fake tabs/mobile frames.

---

## PROMPT 22 — 06 Asistente · Atención humana

Add desktop 1440 px **Asistente · Atención humana** screen. Sidebar Asistente expanded with Atención humana active; topbar Asistente; no internal tabs. Heading **Atención humana**; lifecycle header and `Probar borrador v4` as in frozen system.

Sections:
- `Traspaso a una persona`: switches/checkboxes `Activar traspaso a una persona` (on) and `Solo en horario laboral` (on/off); help tip; requirements panel showing module `Ofrecer traspaso a una persona` listo, `URL del webhook de traspaso` configurada/listo with real link to Ajustes › Integraciones; helper note about publish requirements.
- `Estado del traspaso` (live health panel): real status badge `Asistente activo` / channel WhatsApp `Activo`, pending handoffs 1 link `Requieren atención`, human conversations 1 link `Conmigo`, last successful time, last failure/no recent failures, refresh action; note this is real channel/panel status, not a webhook test.
- `Reglas de seguridad bloqueadas`: locked rules list (alergias/alimentos, médico, legal, etc.) with `Bloqueada` badges and explanation cannot be disabled in Ajustes/JSON/API; no toggle controls.
Bottom action bar Guardar borrador/Publicar v4; Warm Sand shell, no fake controls.

---

## PROMPT 23 — 06 Asistente · Si no sabe

Add desktop 1440 px **Asistente · Si no sabe** screen. Sidebar Asistente expanded with Si no sabe active; topbar Asistente; no internal tabs. Heading **Si no sabe**; description/help tip `Qué hace el asistente cuando no tiene una respuesta aprobada.`; shared lifecycle header and `Probar borrador v4`.

Main focused form:
- FormField `Si no sabe responder` select with options `Pasar a una persona` (selected) and `Rechazo cortés`; helper `Pasar a una persona activa el traspaso y el módulo correspondiente.`; visible validation/error readiness; note/link to configure handoff in Asistente › Atención humana and webhook in Ajustes › Integraciones; avoid capability clutter.
- Keep compact style; bottom action bar Guardar borrador / Publicar v4; Warm Sand shell, white header, no fake/mobile frames.

---

## PROMPT 24 — 06 Asistente · Probar borrador v4

Add desktop 1440 px **Asistente — Probar asistente** simulator state in the same frozen Warm Coral Hospitality system. Show the Assistant screen context dimmed/scrimmed with a large right-side Sheet/panel (or centered wide dialog) for simulation:
- Header `✦ Probar asistente`, subtitle `Simulación local: no se envía por WhatsApp ni se guarda la conversación.`, close control.
- Visible test environment banner `Probando borrador guardado v4 (no publicado)` and notice `La prueba incluye borradores de conocimiento; no se usan en producción hasta publicarse.` / config note.
- Conversation test panel: user message `¿Cuál es su horario de atención?`, assistant reply using published FAQ, metadata chips in muted text: `Respuesta rápida`, `Fuentes usadas: Horario`, `Pasaría a persona: No`, `Datos detectados (sin guardar): ...` where relevant; one example allergy test message/result showing `Regla de seguridad: alergias` and `Pasaría a persona: Sí` (or show scenario chips and one test in progress). Include example scenario chips `Horario`, `Opciones vegetarianas`, `Solicitud de reserva`, `Alergia a cacahuates`; input `Pregunta de prueba` + primary `Enviar`, `Nueva conversación`.
- Clear read-only/simulation cues, focus ring; no fake WhatsApp delivery.

---

## PROMPT 25 — 08 Ajustes · Contenido legal

Add desktop 1440 px **Ajustes · Contenido legal** screen. Sidebar Ajustes expanded with Contenido legal active; topbar Ajustes; no SettingsTabsNav/internal tabs. Heading **Contenido legal**; description `Administra los datos legales, los documentos públicos y su aprobación.`

Standard workspace:
- Header status badge `DRAFT` (warning) + actions primary `Guardar` and secondary `Aprobar contenido legal` (approve disabled/explained when unsaved or placeholders pending); control legal Alert callout explaining saving returns content to DRAFT, DRAFT banner disappears only on Aprobar, single-language docs show only in that language.
- Legales workspace with sticky left section nav (Datos legales, Aviso de privacidad, Términos, Tus derechos etc) and content: grouped legal data form fields Razón social, Domicilio, URL sitio, correo ARCO, URL formulario ARCO, domicilio ARCO, teléfono privacidad, encargado de protección de datos, correo/teléfono, URL aviso integral, última actualización, transferencias; markdown editor + preview for document selected (Aviso de privacidad ES/EN) with locale switch as content control, `Insertar placeholder`, placeholder warnings; synthetic Casa Pelícano legal placeholders pending; save feedback/error states prepared. Warm Sand shell, white header, no fake tabs/mobile frames.

---

## PROMPT 26 — 08 Ajustes · Contenido legal · Aprobar dialog

Add desktop 1440 px **Contenido legal — Confirmar aprobación** state. Keep Contenido legal screen dimmed under modal scrim; centered AlertDialog:
- Title `Confirmar aprobación del contenido legal`; description with admin self-review confirmation `Confirmo que revisé el contenido legal y los placeholders están completos (autorrevisión de admin).`; show summary of documents/locales to approve and placeholder status; if placeholders unresolved show warning/disabled explanation `Guarda los cambios antes de aprobar` / `El contenido inicial aún no está guardado...` as real disabled state context; actions `Cancelar` secondary and `Aprobar contenido legal` primary; visible focus.
Warm Sand tokens, no fake options/mobile frames.

---

## PROMPT 27 — 08 Ajustes · Sistema · Avisos

Add desktop 1440 px **Ajustes · Sistema — Avisos** section screen. Sidebar Ajustes expanded Sistema active; heading Sistema; local settings navigation grouped Negocio/Canales y comunicación/Sistema with Avisos active. Shared lifecycle header (Producción v3, Borrador v4, Cambios sin guardar), concrete draft diff awareness, header `Revisar y publicar`.

Main panels:
- `Avisos por WhatsApp al dueño`: switch `Avisarme por WhatsApp cuando haya handoffs o clientes nuevos` (on) with helper about publish requirements; fields Teléfono del dueño with + international format helper, Nombre de la plantilla de WhatsApp max 64, Idioma de la plantilla (es, en, es_MX, en_US); requirements summary/listo-pendiente badges; note save draft doesn't require data, publish does.
- Optional webhooks for new clients/alerts URL fields with placeholders and helper `ambas URLs son opcionales`; link to Integraciones; sticky bottom unsaved bar (Descartar / Guardar borrador) if dirty; Warm Sand shell, no fake controls/mobile frames.

---

## PROMPT 28 — 08 Ajustes · Sistema · Integraciones

Add desktop 1440 px **Ajustes · Sistema — Integraciones** section. Sidebar Ajustes expanded Sistema; local nav Integraciones active; heading Sistema; lifecycle header.

Main panels:
- `Webhook de traspaso`: URL field (configured synthetic URL or placeholder), requirement callout `Obligatorio al publicar si el traspaso a una persona está activo.` with estado listo/pendiente, link to Asistente › Atención humana.
- `Capacidades de integración`: real WhatsApp channel card showing active/connected/managed-by-support state without fake connect button; configured webhooks list (handoff/lead/alert with Configurado/Sin configurar); `Próximamente` disabled integrations Calendario/reservas en línea and Pagos en línea with `Próximamente` tag and no connect button.
- Help link `Ver guía de integraciones en Ayuda`, optional savebar; Warm Sand shell, no fake integrations/mobile frames.

---

## PROMPT 29 — 08 Ajustes · Sistema · Estado del servicio

Add desktop 1440 px **Ajustes · Sistema — Estado del servicio** section. Sidebar Ajustes expanded Sistema; local nav Estado del servicio active; heading Sistema; lifecycle header.

Main:
- Health summary panel using real statuses: overall `Asistente activo` / success; rows Base de datos (Activo), Canal de WhatsApp (Activo), Modelo/IA (Operativo), last updated time, refresh button `Actualizar estado`; pending handoffs 1 / human conversations 1 links; last success/failure info; include a secondary error/degraded example callout showing how `Requiere atención`/`Sin conexión` and retry would appear (without fake toggle/connection actions). Note connection is managed by Wasistant support, not from panel. Warm Sand shell, no fake controls/mobile frames.

---

## PROMPT 30 — 08 Ajustes · Sistema · Cuenta

Add desktop 1440 px **Ajustes · Sistema — Cuenta** section. Sidebar Ajustes expanded Sistema; local nav Cuenta active; heading Sistema; lifecycle/status context not needed for account (account changes are immediate; avoid publish button confusion).

Main panels:
- Perfil: Nombre Carlos Mendoza, Correo carlos@casapelicano.mx (synthetic), role/tenant caption; Idioma de la interfaz select Español/English; helper about language change; password section button/link `Cambiar contraseña`; Páginas legales links Privacidad, Términos, Tus derechos (and Contenido legal only for admin/legal role note); logout/account actions if real; no fake toggles; Warm Sand shell, white header, no mobile frames.

---

## PROMPT 31 — 08 Ajustes · Sistema · Avanzado

Add desktop 1440 px **Ajustes · Sistema — Avanzado** section. Sidebar Ajustes expanded Sistema; local nav Avanzado active; heading Sistema; lifecycle header.

Main:
- `Opciones avanzadas (JSON)` panel with explanation that editing valid JSON updates form and invalid JSON must be fixed or discarded; large JSON textarea using readable body font (no monospace), showing synthetic Casa Pelícano config JSON snippet; show an inline validation error banner `Tienes un error en el JSON avanzado...`, error line/area, action `Descartar cambios JSON`; sticky bottom unsaved bar `Cambios sin guardar` with `Descartar` and `Guardar borrador`; header `Revisar y publicar`. Do not include real secrets. Warm Sand shell, no fake controls/mobile frames.

---

## PROMPT 32 — 08 Ajustes · Sistema · Cambio de paquete dialog

Add desktop 1440 px **Ajustes — Cambiar tipo de negocio (AlertDialog)** state. Keep Sistema settings screen dimmed under modal scrim; centered AlertDialog:
- Title `Cambiar tipo de negocio a Renta vacacional`; description `Pasaste de Restaurante a Renta vacacional. Revisa lo que se actualizará y conservará antes de aplicar el cambio.`; two digest sections: `Se actualizará` (tipo de negocio, versión del paquete, vocabulario, módulos/horarios/políticas/moneda defaults) and `Se conservará` (datos personalizados de clientes/horarios/políticas/moneda when applicable); note `Tus clientes, catálogo, conocimiento y mensajes no se eliminan ni se sobrescriben.`; actions `Cancelar` secondary and `Aplicar cambio` primary. Clear focus ring; frozen tokens, no fake options/mobile frames.

---

## PROMPT 33 — 08 Ajustes · Sistema · Revisar y publicar

Add desktop 1440 px **Ajustes — Revisar y publicar borrador v4** review state. Show Sistema settings context dimmed/scrimmed with a clear publish review panel/dialog:
- Header `Revisar y publicar borrador v4`; summary `Producción · v3` → `Borrador v4`; concrete diff sections Horarios (2 cambios: apertura martes a domingo / cierre) and Políticas de reserva actualizada; validation checklist with blocking errors vs warnings (show one warning resolved/ready state and one error example state maybe as note; if blocking errors, publish disabled with link to field); note `Los clientes siguen viendo Producción v3 hasta que publiques.`; actions `Cancelar` and `Publicar v4` primary (disabled when blocking validation). Frozen Warm Sand tokens, no fake/mobile frames.

---

## PROMPT 34 — 02 Bandeja · Estados de datos

Add desktop 1440 px **Bandeja — Data states reference board** in the frozen Warm Coral Hospitality system. Use a clean 2x2 labeled state board (not four full shells) demonstrating Bandeja data states with frozen tokens, Warm Sand rail swatch/header context where relevant:
1. `Cargando` — skeleton rows for conversation list, thread messages, context panel; accessible loading label `Cargando conversaciones…`.
2. `Vacía` — no conversations yet copy `Aún no hay conversaciones. Cuando llegue un mensaje por WhatsApp aparecerá aquí.` with guidance to WhatsApp connection; no fake new conversation button.
3. `Error / Reintentar` — inline error state for conversations and thread with `No se pudieron cargar las conversaciones.` + `Reintentar` actions, preserving layout geometry.
4. `Búsqueda / filtro sin resultados` — search `zzz` or active `Requieren atención` filter with no results; clear search/filter action and helpful empty copy.
Label each state; use semantic danger/warning tokens only as needed; no mobile frames.

---

## PROMPT 35 — 02 Bandeja · Conversación humana y envío

Add desktop 1440 px **Bandeja — Human-owned conversation and sending states** screen using frozen Warm Coral Hospitality system and Warm Sand rail. Full-height 1440x1000 three-column layout, no page scroll:
- Selected conversation **Elena Gómez** human-owned (`La atiende una persona` Human indigo inline indicator, not warning/coral); header action `Devolver al asistente` secondary plus Contexto; ownership banner indicates a human owns this conversation and assistant will not reply.
- Active composer enabled: textarea `Escribe tu respuesta` + primary `Enviar`; show an inline sent/processed notice or message delivery metadata for a recent staff message and a failed message example `No se entregó` with retry affordance; keep states distinguishable without fake success.
- Right context rail collapsed state (narrow handle/expand control) plus a compact inset showing context loading and context error/retry examples if space allows, or show context loading/error on a secondary small panel; preserve Contacto/Cliente/Intención sections model. Keep filter chips fit, ownership dots Info blue/slate for Asistente/Human indigo for human; no mobile frames.

---

## PROMPT 36 — 03 Clientes · Tablero

Add desktop 1440 px **Clientes — Tablero (board)** view. Sidebar Clientes active; topbar Clientes; full-height operational layout (no PageLayout header/exterior padding) consistent with Lista.

- Top/list header: `Clientes` + `5 clientes`, segmented view `Lista` / `Tablero` active; compact filter toolbar search + status + completeness.
- Board columns (4) with independent scroll and subtle inset/white surfaces: `Requieren atención`, `Pendientes de confirmar`, `Confirmadas`, `Cerradas`; count per column; compact list cards with customer name, phone/date/time/intent, separate completeness badge (`Completa`/`Incompleta · Faltan datos`), customer lifecycle (`Nuevo`/`Contactado`/`Convertido`), request status (`Por confirmar`/`Confirmada`/`En seguimiento`/`Consulta general`); cards are clickable to open detail (no fake drag/drop unless visibly real; avoid adding drag affordances as fake). Mock Elena Gómez, Ana López, Lucía Ramírez, Tom Becker, Mark Davis placed appropriately. Warm Sand shell; no mobile frames.

---

## PROMPT 37 — 03 Clientes · Estados y variantes

Add desktop 1440 px **Clientes — States and variants reference board** using frozen Warm Coral Hospitality tokens. Show labeled 2x2/2x3 state panels:
1. `Filtros activos / sin resultados` — active filter chips/clear filters, empty result copy `No hay clientes que coincidan con los filtros.` + `Limpiar filtros`.
2. `Cargando` — list/detail skeletons with loading label.
3. `Vacío` — no customers yet copy `Aún no hay clientes. Cuando el asistente tome los datos de un mensaje aparecerán aquí.`.
4. `Error / Reintentar` — error state with retry.
5. `Detalle incompleto` — Mark Davis or Elena Gómez with `Incompleta · Faltan datos` callout, missing fields highlighted, request/consulta details, no fake confirm action.
6. `Proponer otra hora` — reservation detail with time input, `Enviar propuesta` primary, `Cancelar`, note asking customer confirmation. Use Warm Sand tokens, readable labels, no mobile frames.

---

## PROMPT 38 — 04 Catálogo · Crear/editar elemento

Add desktop 1440 px **Catálogo — Crear/editar elemento** state using frozen Warm Coral Hospitality system. Keep Catálogo page context (header/actions/filter/list) visible behind a right-side Sheet/panel (or centered form panel) for editing:
- Panel header `Editar elemento` / `Agregar elemento`, close control; form fields Nombre, Descripción, Categoría, Precio, Moneda, Periodo de servicio select, Etiquetas dietéticas (comma separated), Alérgenos (comma separated), switches/checkboxes `Disponible` and `Alérgenos revisados`; show validation error state (`Completa nombre y categoría` or invalid price) and helper copy; `Guardar` primary + `Cancelar` secondary; show allergen review distinction visibly (declaration vs review toggle).
- Use synthetic Pasta Alfredo example with incomplete declaration/pending review; no fake tabs/mobile frames; Warm Sand tokens.

---

## PROMPT 39 — 04 Catálogo · Importar CSV

Add desktop 1440 px **Catálogo — Importar CSV** state using frozen Warm Coral Hospitality. Catálogo page context + large import panel/card:
- Header `Importar catálogo desde CSV`, description about UTF-8 canonical headers and preview-before-commit; button `Descargar plantilla CSV`; file input `Archivo CSV` + helper max 200 KB; CSV textarea `Contenido CSV` with synthetic header/sample rows; `Duplicados` select (Omitir duplicados / Agregar todos / Fusionar existentes) + help about name/category matching and merge resets fields; actions `Vista previa`, `Confirmar importación` (disabled state), `Cancelar`.
- Preview area with summary `Total: 5 · Válidas: 3 · Inválidas: 1 · Duplicadas: 1`, row list with Válida/Duplicada/Inválida badges, row line numbers, name/category/price, validation errors, duplicate reason; error callout if needed; mutation not implied until confirm. Frozen tokens, no fake/mobile frames.

---

## PROMPT 40 — 04 Catálogo · Diálogos y estados

Add desktop 1440 px **Catálogo — Dialogs and states reference board** using frozen tokens. Show labeled panels:
1. Bulk confirmation AlertDialog for `Marcar como no disponibles` / `Marcar como disponibles` with selected count and Cancelar/Confirmar.
2. Delete confirmation AlertDialog for `Eliminar` item with danger action and cancel.
3. `Cargando` catalog skeleton grid + loading label.
4. `Vacío` catalog empty state copy `Aún no hay elementos en el catálogo. Agrega el primero para que el asistente pueda consultarlo.` with primary `Agregar elemento`.
5. `Error / Reintentar` with retry. Use warm surfaces, focus rings, semantic danger only for destructive/error, no fake options/mobile frames.

---

## PROMPT 41 — 01 Inicio · Estados

Add desktop 1440 px **Inicio — States reference board** using frozen Warm Coral Hospitality tokens. Show labeled state panels:
1. `Cargando` skeleton for attention queue, operational summary and health panel.
2. `Vacío / negocio nuevo` empty first-run state with guidance to configure business/knowledge/assistant and no fabricated metrics.
3. `Error / Reintentar` summary error with `No se pudo cargar el resumen` + `Reintentar`.
4. `Todo al día` no pending actions positive state with `Todo al día` and review catalog/knowledge/assistant links.
5. `Salud: requiere atención / sin conexión` alert states showing health alert tone/inline action `Ver estado del servicio` while keeping metrics visible. Warm Sand tokens, readable labels, no fake controls/mobile frames.

---

## PROMPT 42 — 07 Ayuda · Resultados de búsqueda

Add desktop 1440 px **Ayuda — Search results** screen in frozen Warm Coral Hospitality. Sidebar Ayuda active; topbar Ayuda; standard workspace with Help Center search input active query `reservas` and clear button.
Show result count `4 guías encontradas` and grouped result rows/cards: `Cómo reservar`, `Reservas`, `Preguntas frecuentes`, `Ajustes del paquete` (use grounded config/guide titles), each with category, concise snippet, relevant link `Abrir guía`; left category filter groups; keep search query state; recommended guides/product links secondary; footer disclaimer retained. Use white cards/inline rows with clear hierarchy; no fake search engine claims; no mobile frames.

---

## PROMPT 43 — 07 Ayuda · Búsqueda sin resultados

Add desktop 1440 px **Ayuda — Search no results** state using frozen tokens. Same Help shell/search input query `whatsapp conexión fallida` active; show empty state panel `No encontramos guías para «whatsapp conexión fallida».` with guidance/suggestions `Prueba con: WhatsApp, Estado del servicio, Integraciones`; button/link `Limpiar búsqueda` and recommended guides; categories nav remains; no fake live support/chat; Warm Sand shell, no mobile frames.

---

## PROMPT 44 — 07b Ayuda · Artículo — Conocimiento

Add desktop 1440 px **Ayuda — Artículo: Conocimiento** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Conocimiento` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Conocimiento`; title `Conocimiento`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Registra preguntas frecuentes en español e inglés, revisa las preguntas sin respuesta y mantén los pares completos. Las preguntas en borrador no se usan hasta publicarse.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Crea o completa pares de preguntas, publica los borradores y convierte las brechas en conocimiento aprobado.`; primary contextual action button `Abrir Conocimiento` linking to `/knowledge`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 45 — 07b Ayuda · Artículo — Traducciones ES/EN

Add desktop 1440 px **Ayuda — Artículo: Traducciones ES/EN** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Traducciones ES/EN` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Traducciones ES/EN`; title `Traducciones ES/EN`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Agrupa cada pregunta con su versión en inglés, revisa filtros y estados de borrador o publicación, y aprueba el par cuando ambas versiones estén listas.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Abre Traducciones ES/EN, filtra las que faltan y guarda o aprueba el par completo.`; primary contextual action button `Abrir Traducciones ES/EN` linking to `/knowledge?view=translations`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 46 — 07b Ayuda · Artículo — Preguntas archivadas

Add desktop 1440 px **Ayuda — Artículo: Preguntas archivadas** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Preguntas archivadas` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Preguntas archivadas`; title `Preguntas archivadas`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Archivar retira una pregunta de la lista activa sin borrar su historial. Puedes encontrarla con el filtro Archivadas y restaurarla como borrador para revisarla y publicarla de nuevo.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Filtra por Archivadas, elige una pregunta y usa Restaurar si vuelve a ser útil.`; primary contextual action button `Abrir Conocimiento` linking to `/knowledge`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 47 — 07b Ayuda · Artículo — Editar horarios y políticas

Add desktop 1440 px **Ayuda — Artículo: Editar horarios y políticas** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Editar horarios y políticas` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Editar horarios y políticas`; title `Editar horarios y políticas`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Los horarios, cierres, última hora de servicio y políticas se editan solo en Conocimiento › Información y políticas. Los cambios se guardan como borrador y el asistente usa la versión publicada.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Entra a Información y políticas, ajusta los datos y publica la configuración para aplicarlos.`; primary contextual action button `Editar información y políticas` linking to `/knowledge?view=information`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 48 — 07b Ayuda · Artículo — Duplicados, validación y vista previa

Add desktop 1440 px **Ayuda — Artículo: Duplicados, validación y vista previa** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Duplicados, validación y vista previa` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Duplicados, validación y vista previa`; title `Duplicados, validación y vista previa`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Antes de guardar una pregunta, el panel avisa si ya existe otra igual en el mismo idioma y te permite seguir editando o guardar de todos modos. Los errores de validación te llevan al campo correspondiente y la vista previa muestra la pregunta y respuesta aprobada en solo texto.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Revisa el aviso de duplicados, corrige los campos marcados y confirma la vista previa antes de guardar.`; primary contextual action button `Abrir preguntas` linking to `/knowledge?view=questions`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 49 — 07b Ayuda · Artículo — Preguntas sin respuesta

Add desktop 1440 px **Ayuda — Artículo: Preguntas sin respuesta** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Preguntas sin respuesta` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Preguntas sin respuesta`; title `Preguntas sin respuesta`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Cuando el asistente no puede responder con conocimiento publicado, la pregunta aparece agrupada por idioma. Puedes usarla como pregunta, marcarla como resuelta, descartarla con confirmación o vincularla a una pregunta publicada; si vuelve a preguntarse después de resolverla, reaparece.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Revisa el periodo, elige una acción por pregunta y corrige o publica la pregunta base cuando corresponda.`; primary contextual action button `Revisar preguntas sin respuesta` linking to `/knowledge?view=gaps`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 50 — 07b Ayuda · Artículo — Comportamiento del asistente

Add desktop 1440 px **Ayuda — Artículo: Comportamiento del asistente** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Comportamiento del asistente** active with Brand Soft Fill + Brand Solid left indicator; article `Comportamiento del asistente` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Comportamiento del asistente › Comportamiento del asistente`; title `Comportamiento del asistente`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `En Asistente ajustas tono, largo de respuesta, datos que pide para reservas y qué hace cuando no tiene una respuesta aprobada.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Guarda un borrador para conservar cambios y publica cuando quieras aplicarlos al asistente activo.`; primary contextual action button `Abrir Asistente` linking to `/assistant`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 51 — 07b Ayuda · Artículo — Datos que pide el asistente

Add desktop 1440 px **Ayuda — Artículo: Datos que pide el asistente** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Comportamiento del asistente** active with Brand Soft Fill + Brand Solid left indicator; article `Datos que pide el asistente` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Comportamiento del asistente › Datos que pide el asistente`; title `Datos que pide el asistente`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Marca los datos que el asistente pedirá cuando falten al registrar una solicitud. El paquete del negocio adapta el vocabulario y recomienda campos; los datos sin marcar no son obligatorios y el asistente puede guardar solicitudes incompletas con los datos que la persona ya escribió.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Entra a Asistente › la pestaña de solicitudes, revisa los recomendados y guarda o publica.`; primary contextual action button `Configurar datos solicitados` linking to `/assistant?tab=reservas`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 52 — 07b Ayuda · Artículo — Probar el asistente

Add desktop 1440 px **Ayuda — Artículo: Probar el asistente** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Comportamiento del asistente** active with Brand Soft Fill + Brand Solid left indicator; article `Probar el asistente` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Comportamiento del asistente › Probar el asistente`; title `Probar el asistente`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `La prueba es una simulación local: no envía mensajes por WhatsApp ni guarda conversaciones. Usa la configuración guardada (borrador si existe o publicada) y el detalle de conocimiento permitido; los cambios sin guardar no entran en la prueba.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Guarda un borrador si quieres probar cambios recientes y usa el botón Probar asistente.`; primary contextual action button `Abrir simulación` linking to `/assistant?preview=1`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 53 — 07b Ayuda · Artículo — Reglas de seguridad bloqueadas

Add desktop 1440 px **Ayuda — Artículo: Reglas de seguridad bloqueadas** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Operación y atención humana** active with Brand Soft Fill + Brand Solid left indicator; article `Reglas de seguridad bloqueadas` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Operación y atención humana › Reglas de seguridad bloqueadas`; title `Reglas de seguridad bloqueadas`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Estas reglas se aplican en el servidor antes de las respuestas normales y no se pueden desactivar en Ajustes, en el JSON avanzado ni en la API. Si el traspaso a una persona está activo, la conversación pasa a una persona; si no, el asistente responde con un rechazo de seguridad.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Revisa las categorías bloqueadas en Asistente › Atención humana y configura el traspaso si quieres derivar esos casos.`; primary contextual action button `Ver reglas y traspaso` linking to `/assistant?tab=atencion-humana`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 54 — 07b Ayuda · Artículo — Atención humana

Add desktop 1440 px **Ayuda — Artículo: Atención humana** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Operación y atención humana** active with Brand Soft Fill + Brand Solid left indicator; article `Atención humana` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Operación y atención humana › Atención humana`; title `Atención humana`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Al activar el traspaso se habilita también el módulo de traspaso. Para publicar necesitas la URL del webhook en Ajustes › Integraciones; puedes guardar el borrador antes de configurarla. La pestaña Atención humana muestra el estado real del canal y del panel, no una prueba del webhook.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Activa el traspaso en Asistente, configura el webhook en Integraciones y publica la configuración.`; primary contextual action button `Configurar atención humana` linking to `/assistant?tab=atencion-humana`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 55 — 07b Ayuda · Artículo — Información y políticas

Add desktop 1440 px **Ayuda — Artículo: Información y políticas** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Conocimiento y respuestas** active with Brand Soft Fill + Brand Solid left indicator; article `Información y políticas` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Conocimiento y respuestas › Información y políticas`; title `Información y políticas`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Horarios, cierres, última hora de servicio y políticas se editan solo en Conocimiento › Información y políticas. Esos datos alimentan al asistente y se aplican al publicar.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Revisa horarios y políticas, guarda el borrador y publícalo para que el asistente use la versión vigente.`; primary contextual action button `Abrir Conocimiento` linking to `/knowledge`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 56 — 07b Ayuda · Artículo — WhatsApp, salud e integraciones

Add desktop 1440 px **Ayuda — Artículo: WhatsApp, salud e integraciones** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **WhatsApp e integraciones** active with Brand Soft Fill + Brand Solid left indicator; article `WhatsApp, salud e integraciones` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › WhatsApp e integraciones › WhatsApp, salud e integraciones`; title `WhatsApp, salud e integraciones`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `La salud del canal muestra el estado real de WhatsApp, base de datos y modelo. La conexión de WhatsApp se gestiona con soporte; los webhooks y avisos al dueño se configuran en Ajustes.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Revisa Estado del servicio, configura avisos o webhooks en Ajustes y reintenta si un servicio aparece con error.`; primary contextual action button `Abrir Ajustes` linking to `/settings#whatsapp`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 57 — 07b Ayuda · Artículo — Tipo de negocio y paquete

Add desktop 1440 px **Ayuda — Artículo: Tipo de negocio y paquete** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Cuenta y administración** active with Brand Soft Fill + Brand Solid left indicator; article `Tipo de negocio y paquete` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Cuenta y administración › Tipo de negocio y paquete`; title `Tipo de negocio y paquete`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Cambiar el tipo de negocio muestra una vista previa de los valores que se actualizarán y los que conservarás personalizados antes de aplicar el paquete. No sobrescribe tus datos ya editados.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Selecciona el tipo de negocio en Ajustes › Negocio, revisa la vista previa y confirma.`; primary contextual action button `Elegir tipo de negocio` linking to `/settings#negocio`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 58 — 07b Ayuda · Artículo — Avisos al dueño y webhooks

Add desktop 1440 px **Ayuda — Artículo: Avisos al dueño y webhooks** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Cuenta y administración** active with Brand Soft Fill + Brand Solid left indicator; article `Avisos al dueño y webhooks` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Cuenta y administración › Avisos al dueño y webhooks`; title `Avisos al dueño y webhooks`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Los avisos por WhatsApp al dueño son distintos de los webhooks. Para activar avisos y publicar necesitas teléfono, nombre de plantilla e idioma; puedes guardar un borrador antes. Los webhooks de clientes y alertas son opcionales y el de traspaso se configura aparte.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Configura avisos o webhooks en Ajustes › Avisos e Integraciones y guarda o publica.`; primary contextual action button `Configurar avisos` linking to `/settings#avisos`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 59 — 07b Ayuda · Artículo — Integraciones y estado real

Add desktop 1440 px **Ayuda — Artículo: Integraciones y estado real** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **WhatsApp e integraciones** active with Brand Soft Fill + Brand Solid left indicator; article `Integraciones y estado real` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › WhatsApp e integraciones › Integraciones y estado real`; title `Integraciones y estado real`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Las integraciones muestran solo capacidades reales: el estado del canal de WhatsApp se gestiona con el equipo de Wasistant y los proveedores futuros están deshabilitados sin botones de conexión simulada. Los webhooks se usan cuando sus URLs están configuradas.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Revisa Integraciones, configura las URLs necesarias y consulta Estado del servicio si algo falla.`; primary contextual action button `Ver integraciones` linking to `/settings#integraciones`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 60 — 07b Ayuda · Artículo — Validación y cambios sin publicar

Add desktop 1440 px **Ayuda — Artículo: Validación y cambios sin publicar** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Cuenta y administración** active with Brand Soft Fill + Brand Solid left indicator; article `Validación y cambios sin publicar` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Cuenta y administración › Validación y cambios sin publicar`; title `Validación y cambios sin publicar`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `Si la configuración tiene errores, el resumen te permite saltar al campo o a la pantalla que corresponde. El panel de cambios compara el borrador actual con lo publicado por secciones, sin mostrar valores sensibles.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Corrige los errores, revisa el resumen de cambios y publica cuando esté listo.`; primary contextual action button `Abrir Ajustes` linking to `/settings`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.

---

## PROMPT 61 — 07b Ayuda · Artículo — Cuenta y legal

Add desktop 1440 px **Ayuda — Artículo: Cuenta y legal** screen in the frozen Warm Coral Hospitality system. Sidebar Ayuda active; topbar Ayuda. Reuse the established article reading layout (same as Puesta en marcha):
- Left sticky Help category navigation on subtle surface with search; current category **Cuenta y administración** active with Brand Soft Fill + Brand Solid left indicator; article `Cuenta y legal` selected in list; other categories compact.
- Main white reading column: breadcrumb `Ayuda › Cuenta y administración › Cuenta y legal`; title `Cuenta y legal`; metadata `Actualizado 30 dic 2026 · 3 min de lectura`; introduction grounded in the approved guide content: `En Cuenta puedes cambiar el idioma, la contraseña y consultar los enlaces legales públicos. El contenido legal editable solo está disponible para roles admin o legal.`; provide numbered/structured steps or sections derived strictly from this approved content (do not invent features); a highlighted `Siguiente paso` panel with `Actualiza tu contraseña si es necesario y revisa los documentos legales antes de compartirlos con clientes.`; primary contextual action button `Abrir Cuenta` linking to `/settings#cuenta`; secondary action where useful.
- Right outline/related panel: `En esta guía` anchors based on the sections; `Guías relacionadas` with 2–3 relevant guides; footer disclaimer retained `Estas guías explican cómo usar el panel. No sustituyen los documentos legales ni abren soporte en vivo.`
Use semantic tokens, readable hierarchy, accessible links/focus; no fake controls/mobile frames.
