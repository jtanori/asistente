# Wasistant dashboard redesign — Stitch prompts (1–8)

> Source for the `dashboard-redesign` prompt set in
> `design-system/preview/stitch.mjs`. Generate sequentially in the **existing
> landing-page Stitch project**. One prompt = one desktop 1440 px screen. Never
> create a new project or overwrite landing screens. Prompt 1 establishes the
> dashboard shell and Inicio; prompts 2–8 preserve that shell and visual system.
> Keep the mock dataset in `DESIGN.md` consistent across screens.

---

## PROMPT 1 — Inicio

Add one new desktop web screen at 1440 px to this existing Stitch project. Do
not modify, regenerate, or replace the existing public landing-page screens.
This is the first screen of the Wasistant dashboard redesign and establishes
the dashboard visual system and shared application shell in the same Stitch
project.

Use Wasistant **Warm Hospitality Operations**: warm ivory/sage canvas `#F7F8F4`,
white cards `#FFFFFF`, subtle tinted rail surfaces `#F1F3EE`, teal primary/AI
`#0F766E` with soft teal `#E6F4F1`, ink `#1E2126`, muted text `#62666F`, border
`#ECEAE4`, amber attention `#D97706`/`#FEF3C7` with text `#3F2D0B`, indigo
human state `#4F46E5`/`#EEF2FF`, success `#15803D`, destructive `#B42318`, and
terracotta brand accents only. No purple gradients, dark mode, monospace text,
or generic blue SaaS look. Font Plus Jakarta Sans; 14 px body; cards 12 px
radius, 1 px border, subtle shadow; buttons/inputs 8 px radius; badges 8 px, not
pills; visible 2 px teal focus rings.

Shared shell to establish now and reuse:

- Left sidebar 248 px, white, right border. Brand block: teal rounded-square `W`
  mark, **Casa Pelícano** semibold with caption **Wasistant**, no fake tenant
  switcher.
- Sidebar navigation in this exact order: **Inicio** (alt), **Bandeja**,
  **Clientes**, **Catálogo**, **Conocimiento** (collapsible, BookOpen icon,
  chevron), **Asistente** (collapsible, Sparkles icon, chevron), **Ayuda**,
  **Ajustes** (collapsible, Settings icon, chevron). Flat items and collapsible
  parent labels all start at the same left edge: icon, then left-aligned title,
  then chevron at far right for parents. Never center parent labels. On Inicio,
  Inicio is active with soft teal surface and teal text/icon; Counts/other
  parents are collapsed. No fake badges or sidebar buttons.
- Top bar 64 px sticky, translucent canvas, bottom border: sidebar toggle,
  vertical separator, `Inicio` label on the left; right side real health pill
  with green dot and `Activo`, then account menu `CM` avatar + `Carlos Mendoza`
  + chevron. No global search, bell, language switcher, shortcut hints, or fake
  review drawer.
- Standard page layout: 24 px padding, max content width ~1152 px, 12-column
  grid, one page header with title, description, and actions.

Inicio screen content:

- Page header title **Inicio**. Description: `Hola, Carlos Mendoza · Estado
  actual de tu asistente y accesos rápidos.` Actions at right: primary teal
  button `✦ Probar asistente` and outline button `Actualizar resumen`.
- Section `Resumen operativo` with a grid of white metric cards showing clear
  definitions and links; use mock numbers: Conversaciones abiertas `4`, Con el
  asistente `2`, Handoffs activos `1` (indigo/amber attention link to
  `Requieren atención` and `Conmigo`), Clientes nuevos `3`, Reservas por
  confirmar `1`, Mejora de conocimiento with `2` Preguntas sin respuesta (30
  días) and `2` Borradores por publicar, Fallos registrados (histórico) `0`.
  Use tabular numerals, strong hierarchy, and do not add undefined metrics.
- `Estado del asistente` card showing Activo + `Canal de WhatsApp: Activo`,
  last successful message, no recent failures, and a link to the service
  status.
- `Siguientes pasos` card with three clear action rows/links: `Atiende
  conversaciones que esperan a una persona` (1), `Revisa las solicitudes de
  reserva por confirmar` (1), `Mejora tu conocimiento` (2 sin respuesta · 2
  borradores).
- Show a small last-updated line: `Último evento: hoy, 09:42`. Keep the screen
  calm, operational, and scannable; no chart decorations, gradients, or invented
  data.

---

## PROMPT 2 — Bandeja

Add one new desktop web screen at 1440 px to the same Stitch project, using the
dashboard shell and visual system established in the Inicio screen. Preserve
the sidebar (Bandeja active), top bar, colors, typography, radii and mock tenant
Casa Pelícano. Do not touch landing screens.

Critical layout contract: this is a **full-height three-column operations
screen** below the 64 px shell top bar. Do **not** use a PageLayout title
header, page description, exterior padding, max-width, or page scroll. The
three columns fill the viewport height; each column scrolls independently with
visible boundaries and distinct surfaces:

1. **Conversation list column** (~320–340 px, subtle tinted rail `#F1F3EE`,
   right border): compact title `Conversaciones`, filter chips `Todas`
   (selected), `Asistente`, `Requieren atención`, `Conmigo`; search input
   `Buscar conversaciones…` with search icon; row list with clear selected,
   hover, unread/attention hierarchy. Show rows:
   - **Sophia Miller** — `Espera atención`, wait 12 min, amber attention accent,
     preview `I have a peanut allergy—what can I eat?`, EN chip.
   - **Ana López** — selected row (soft teal surface + left teal accent),
     preview `Quiero reservar para 4 el viernes 20 a las 20:30`, owner
     `Asistente` with teal dot, time.
   - **Roberto Martínez** — `¿Cuál es su horario de atención?`, owner
     `Asistente`.
   - **Elena Gómez** — owner `La atiende una persona` with indigo dot, preview
     about changing a reservation.
   - **Mark Davis** — EN, `Do you have parking?`, owner `Asistente`.
2. **Conversation thread column** (fluid center, white surface): thread header
   with `Ana López`, phone `+52 662 555 0142`, owner `Asistente` with teal dot;
   right actions secondary `Contexto` and primary/outline `Tomar conversación`.
   Message log with customer bubbles left in soft neutral, assistant bubbles
   right with teal sparkle `✦` and soft teal background `#E6F4F1`, timestamps
   and sender captions (`Cliente · 20:27`, `Asistente · 20:28`). Conversation:
   Ana asks for a table Friday 20 at 20:30 for 4; assistant asks/confirms name
   and says the request was received and is **not confirmed** yet; show summary
   of captured data. At bottom, composer region with note `Toma la conversación
   para responder. El asistente no responderá mientras tanto.` and a disabled
   message field `Escribe tu respuesta` plus disabled `Enviar`, making the
   ownership state clear without fake activity.
3. **Context column** (~360 px, cool white/tinted rail with left border):
   heading `Contexto`, then `Contacto` card with Nombre `Ana López`, Teléfono,
   Estado `Asistente`, Último mensaje, Conversación desde. Then `Cliente`
   section with `Ver clientes` link, status select `Nuevo`, and captured data
   from Ana's lead: Intención `Reserva`, Fecha `Viernes 20`, Hora `20:30`,
   Personas `4`, Nota `Solicitud recibida, no confirmada`. Include `Abrir
   conversación` / history details if useful. Do not invent private notes or
   fake CRM fields.

Use clear visual hierarchy: selected conversation row, subtle dividers,
elevated composer, amber attention only for Sophia, teal for active/AI, indigo
for human-owned. Ensure accessible labels, visible focus, and independent
column scroll regions. No mobile frames.

---

## PROMPT 3 — Clientes

Add one new desktop web screen at 1440 px to the same Stitch project, using the
established dashboard shell and visual system. Sidebar has **Clientes** active;
top bar shows `Clientes`; keep landing screens untouched.

Critical layout contract: full-height **master-detail** view below the shell
top bar. Do **not** use a PageLayout title header, page description, exterior
padding/max-width, or document/page scroll. Two panels fill the viewport and
scroll independently with clear surface separation:

- **List panel** (~440–480 px, subtle tinted rail `#F1F3EE`, right border).
  Header inside the panel: title `Clientes`, count `5 clientes`, and a
  segmented control `Lista` (selected) / `Tablero`. Below: filter block with
  search field `Buscar clientes` (placeholder `Nombre, teléfono, servicio, fecha
  o notas`), status select `Todos los estados`, completeness select `Todas las
  solicitudes`, and optional `Limpiar filtros` link when active. Group rows under
  `Solicitudes completas` and `Solicitudes incompletas`, with each row showing
  name, phone, date/time/intent, status select or badge, and an amber `Faltan
  datos` badge on incomplete requests. Mock rows: Ana López (Nuevo, complete,
  pending confirmation), Lucía Ramírez (Contactado, complete, en seguimiento),
  Tom Becker (Convertido, complete, confirmed), Elena Gómez (Contactado,
  incomplete, human follow-up), Mark Davis (Nuevo, incomplete, parking
  question). Selected row = **Ana López** with soft teal surface + left accent.
- **Detail panel** (fluid right, white surface). Top link `Volver a clientes`;
  header `Ana López`, phone `+52 662 555 0142`, status select `Nuevo`; then
  `Datos de la reserva` card with Fecha `Viernes 20`, Hora `20:30`, Personas
  `4`, Área `Terraza`, Notas `Cumpleaños, mesa junto al patio` (synthetic); a
  small amber notice `Solicitud recibida, no confirmada`; action row with
  primary `Confirmar`, secondary `Proponer otra hora`, and quiet link `Sin
  lugar`; status history line `2 cambios registrados`; then `Conversación`
  section with a compact linked preview and `Abrir conversación` action.
  Do not add fake tabs, fake payment fields, or notes features.

Hierarchy: list rail is quieter, detail panel is primary; status badges and
actions are unambiguous; selected row stands out; keyboard focus visible;
independent panel scroll. No mobile frames.

---

## PROMPT 4 — Catálogo

Add one new desktop web screen at 1440 px to the same Stitch project, using the
established dashboard shell and visual system. Sidebar has **Catálogo** active;
top bar shows `Catálogo`; keep landing screens untouched.

Standard page layout: 24 px padding, max width ~1152 px, sticky 64 px top bar.
Page header title **Catálogo**, description `Administra los elementos de tu
catálogo. El asistente solo usa lo que esté disponible.` Right actions:
outline `Actualizar`, outline `Importar CSV`, primary teal `Agregar elemento`.

Below the header:

- A filter toolbar card with search input `Buscar en el catálogo` (placeholder
  `Nombre, categoría, descripción o etiqueta`), category select `Todas las
  categorías`, availability select `Todos`, and result count `Mostrando 7 de 7
  elementos`. Keep filters visually distinct from the cards.
- A clean responsive catalog list/card grid (2–3 columns at 1440 px) with real
  item details, checkbox selection, and clear hierarchy per item:
  - Guacamole tradicional — Entradas — `$180 MXN` — Disponible — tags vegano,
    sin gluten — `Alérgenos revisados`.
  - Tacos de pescado — Platos fuertes — `$240 MXN` — Disponible — alérgenos
    `Pescado` — revisados.
  - Enchiladas de pollo — Platos fuertes — `$220 MXN` — Disponible — alérgenos
    `Lácteos` — revisados.
  - Pasta Alfredo — Platos fuertes — `$210 MXN` — Disponible — **amber warning
    badge `Alérgenos sin revisar`**; never say it is safe.
  - Flan de vainilla — Postres — `$110 MXN` — Disponible — alérgenos `Lácteos,
    Huevo` — revisados.
  - Agua de horchata — Bebidas — `$65 MXN` — Disponible — sin alérgenos
    declarados — revisados.
  - Menú infantil — Infantil — `$150 MXN` — **No disponible** badge in muted
    neutral — alérgenos `Lácteos` — revisados.
- Show one selected item (e.g. Pasta Alfredo) to reveal a bulk action bar with
  `1 seleccionado`, `Seleccionar visibles`, `Limpiar selección`, secondary
  `Marcar no disponibles`, and primary/outline `Marcar disponibles`. Keep all
  controls real and grounded in these items. Do not render the create/edit form
  or CSV import panel in this main-screen mock; those are later states.
- Use status badges (Disponible = green soft, No disponible = neutral/muted,
  Alérgenos sin revisar = amber soft), clear price emphasis, and calm spacing.
  Avoid a monotonous single-color table; differentiate card surfaces, tags and
  metadata. No fake integrations, no mobile frames.

---

## PROMPT 5 — Conocimiento · Preguntas

Add one new desktop web screen at 1440 px to the same Stitch project, preserving
the established dashboard shell and visual system. Sidebar shows **Conocimiento
expanded** with its submenu, and **Preguntas** as the active submenu item (soft
teal surface + left accent); the other submenu items — Traducciones ES/EN, Por
enseñar, Información y políticas — are visible but inactive. Top bar shows
`Conocimiento`. Keep landing screens untouched.

Critical navigation contract (#311): there is **no in-page tab bar** and no
duplicate navigation. The sidebar submenu is the only navigation, and the page
heading is **Preguntas**.

Standard page layout: 24 px padding, max width ~1152 px. Page header title
**Preguntas**, description `El asistente solo responde con preguntas
publicadas.` No fake primary action in the header unless it maps to the form
below.

Content: a two-column workspace (main ~2fr, side ~1fr, gap 20 px):

- **Left/main column: saved questions.**
  - Filter row with search `Buscar pregunta, respuesta o categoría`, status
    select `Activas` (options conceptually Publicadas, Borradores, Archivadas),
    language select `Todos los idiomas` (Español/English), topic select `Todas
    las categorías`, count `Mostrando 6 preguntas`. Include HelpTip inline.
  - Readable list/table of FAQ items with question, category/language, status
    badges (`Publicada` green soft, `Borrador` amber soft, `Archivada` neutral),
    updated date, and row actions `Editar`, `Publicar` (drafts), `Archivar`.
    Mock rows: Horario (ES/EN Publicada), Ubicación (ES/EN Publicada), Cómo
    reservar (ES/EN Publicada), Métodos de pago (ES/EN Publicada), Mascotas
    (ES/EN Borrador), `¿Tienen estacionamiento?` (ES Borrador with `Falta una
    traducción` / EN missing marker). Use row separators and subtle hover; no
    internal tabs.
- **Right/side column: `Nueva pregunta` form card.**
  - Fields: Categoría (select placeholder `Servicios` or `Reservas`), Idioma
    (Español selected), Pregunta (input placeholder `¿Tienen kayaks?` adapted
    to a restaurant example `¿Tienen opciones sin gluten?`), Respuesta aprobada
    (textarea with a grounded sample answer), helper note `El asistente solo
    responde con preguntas publicadas.` Buttons: primary `Guardar`, secondary
    `Cancelar`. Show a small amber duplicate warning card as an example:
    `Posible pregunta duplicada` with actions `Seguir editando` / `Guardar de
    todos modos` only if it helps hierarchy; otherwise leave it as a subtle
    inline note — do not clutter.
  - Below/inside side column: `Vista previa de la respuesta` read-only card
    with note `Así verá el asistente esta pregunta y respuesta aprobada cuando
    la publiques. Vista de solo lectura.` Render plain text only (no WhatsApp
    mockup, no fake send button).
- Show clear focus states, validation-ready form hierarchy, and accessible
  labels. Do not add fake features, tabs, charts, or mobile frames.

---

## PROMPT 6 — Asistente · Personalidad

Add one new desktop web screen at 1440 px to the same Stitch project, preserving
the established dashboard shell and visual system. Sidebar shows **Asistente
expanded** with submenu **Personalidad** active (soft teal surface + left
accent), with Reservas, Atención humana, Si no sabe visible but inactive. Top
bar shows `Asistente`. Keep landing screens untouched.

Critical navigation contract (#311): no internal tab bar. The sidebar submenu is
the only navigation, and the page heading is **Personalidad**.

Standard page layout: 24 px padding, max width ~1152 px. Page header title
**Personalidad**, description `Define cómo responde tu asistente: tono, datos
que pide, traspaso y comportamiento si no sabe.` Right action: secondary
`✦ Probar asistente` button (opens later simulation; no fake dialog in this
mock). Status badges near header/actions: `Publicada v3` green soft, `Borrador
v4 sin publicar` amber soft, and `Cambios sin guardar` amber soft when dirty.

Content:

- Inline HelpTip card/title `Personalidad y respuestas` with concise guidance
  and link to help.
- Main white form card with clear sections:
  - Checkboxes: `El asistente responde mensajes` (checked), `Respuestas
    automáticas` (checked).
  - Two-column fields: Tono select `Amigable` (options Amigable, Formal,
    Conciso), Largo máximo de respuesta numeric input `600` with helper range
    100–4000.
  - `Qué puede hacer`: checkboxes `Preguntas frecuentes` (checked), `Capturar
    clientes cuando pidan cotización` (checked), `Ofrecer traspaso a una
    persona` (checked), with muted note that vertical-specific modules are
    activated by the business package and real-time availability is not yet
    available.
- A subtle secondary card or info panel showing `Personalidad` summary or
  guidance is optional; do not invent AI preview chat in this screen.
- Bottom action bar aligned right/within content: secondary `Guardar borrador`,
  primary teal `Publicar`. Keep save/publish hierarchy obvious. Do not show
  inactive tab content, fake toggles, or mobile frames.

---

## PROMPT 7 — Ayuda

Add one new desktop web screen at 1440 px to the same Stitch project, preserving
the established dashboard shell and visual system. Sidebar has **Ayuda**
active; top bar shows `Ayuda`; keep landing screens untouched.

Standard page layout: 24 px padding, max width ~1152 px. Page header title
**Ayuda**, description `Guías breves por tarea para configurar y operar tu
asistente.` No fake search or support-chat button.

Content: two-column reading layout (left sticky section navigation ~208 px,
right card column ~1fr, gap 20 px):

- Left nav panel/card with subtle tinted surface, accessible heading/list of
  anchors matching real guide sections: Puesta en marcha, Conocimiento,
  Traducciones ES/EN, Preguntas archivadas, Editar horarios y políticas,
  Duplicados y validación, Preguntas sin respuesta, Comportamiento del
  asistente, Datos que pide el asistente, Probar el asistente, Reglas de
  seguridad bloqueadas, WhatsApp y salud, Cuenta y legal, Ajustes del paquete,
  Avisos y webhooks, Integraciones, Validación y publicación. Show the first
  items visible and allow the sidebar to scroll internally; highlight the
  current section (`Puesta en marcha`) with a soft teal background/left accent.
- Right column: readable guide cards with clear heading hierarchy, short body
  copy, and a distinguished `Siguiente paso` line, plus a relevant link with
  visible anchor/deep link styling. Start with:
  - **Puesta en marcha** — body about completing business, hours, knowledge,
    behavior and test steps, then reviewing the summary, connecting WhatsApp
    and publishing; `Siguiente paso: Avanza por cada paso, prueba el asistente
    y publica cuando el resumen no tenga pendientes.` Link `Ir a Puesta en
    marcha`.
  - **Conocimiento** — body about Spanish/English FAQs, unanswered questions
    and drafts not being used until published; next step about creating or
    completing pairs and publishing drafts; link `Abrir Conocimiento`.
  - **Traducciones ES/EN** — body about pairing each question with its English
    version and reviewing draft/publish states; link `Abrir Traducciones
    ES/EN`.
  - **Atención humana** — body about enabling handoff, configuring webhook URL
    in Ajustes › Integraciones, and that the live handoff status is real, not a
    webhook test; link `Configurar atención humana`.
- Use calm readable typography (body 14–15 px, generous line-height), card
  borders, subtle dividers, and clear link affordance. Include the footer note:
  `Estas guías explican cómo usar el panel. No sustituyen los documentos
  legales ni abren soporte en vivo.` No fake controls, no live chat, no mobile
  frames.

---

## PROMPT 8 — Ajustes · Sistema

Add one new desktop web screen at 1440 px to the same Stitch project, preserving
the established dashboard shell and visual system. Sidebar shows **Ajustes
expanded** with submenu **Sistema** active (soft teal surface + left accent) and
**Contenido legal** visible but inactive (admin/legal roles). Top bar shows
`Ajustes`. Keep landing screens untouched.

Critical navigation contract (#311): remove any `SettingsTabsNav`/in-page tab
bar (Sistema / Contenido legal). The sidebar submenu is the only top-level
navigation, and the page heading is **Sistema**.

Standard page layout: 24 px padding, max width ~1152 px. Page header title
**Sistema**, description `Administra tu negocio, la conexión de WhatsApp,
avisos, integraciones y tu cuenta.` Right header actions: status badges
`Publicada v3` green soft, `Borrador v4 sin publicar` amber soft, `Cambios sin
guardar` amber soft, and primary teal `Publicar` button.

Content: settings workspace with a local anchor navigation column (~192 px,
sticky) and section cards in the main column, plus a sticky save bar at the
bottom of the content area:

- Local section nav labels: `Negocio` (active), `WhatsApp`, `Avisos`,
  `Integraciones`, `Estado del servicio`, `Cuenta`, `Avanzado`.
- Feedback area: `Cambios respecto a lo publicado` summary card with badges
  `Horarios` and `Políticas`; a subtle validation/help card if needed.
- Section card **Tu negocio**: fields Nombre del negocio `Casa Pelícano`, Tipo
  de negocio `Restaurante`, Zona horaria `America/Hermosillo` with helper that
  the published timezone controls panel dates, Idiomas disponibles `Español` +
  `English` (selected), Idioma por defecto `Español`, Moneda `MXN`, Días de
  retención `90` with helper 7–3650. Use FormField labels, help text, and
  accessible input styling. Show a package-preview/help link if grounded, but
  do not open fake AlertDialog in this main-screen mock.
- Below, show the start of **Cómo responde** / next sections as part of the
  scrollable stack, or keep the first card fully detailed and show sticky local
  nav indicating more sections. Avoid fake data or invented integrations.
- Sticky save bar at bottom of main content: status text `Cambios sin guardar`
  + secondary `Descartar` + secondary/outline `Guardar borrador`. The header
  `Publicar` remains the primary publish action; do not duplicate a second
  publish button confusingly. Ensure the page reads as a dense but organized
  settings surface, not a wall of identical cards. No fake tab bars, no charts,
  no mobile frames.
