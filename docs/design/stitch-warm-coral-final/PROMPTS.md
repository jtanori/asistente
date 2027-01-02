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
