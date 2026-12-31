# Wasistant — Stitch sequential prompts

> **Exploration/reference artifact.** These prompts are exploratory visual
> inputs, not the production design system or acceptance proof. The canonical
> ACME-UI adoption strategy, token-parity gate, and real-component spike gate
> live in
> [`docs/design/wasistant-acme-adoption-plan.md`](docs/design/wasistant-acme-adoption-plan.md).
> Do not expand fixture/Stitch output until that spike passes.

## How to use this file

1. Copy **Prompt 0** into a new Stitch project and generate the master style and
   shared shell.
2. Copy each following prompt into the **same project**, one at a time and in
   order. Do not paste all prompts together; that merges the pages.
3. Each prompt describes one page or one clearly bounded view. All screens are
   static design mocks unless the prompt says otherwise; do not wire real APIs.
4. Keep the restaurant mock tenant, Spanish UI copy, colors, typography, sidebar,
   and mock data consistent. Use **desktop frames at 1440 px only** for the
   current sequence. Do not request or generate 375 px mobile frames yet.

## Current scope: desktop-only (mobile deferred)

The current Stitch sequence replaces the existing Wasistant UI with the actual
ACME-UI-based product screens. For now it is **Web / desktop at 1440 px only**:
mixing `1440 px and 375 px` in one prompt makes Stitch choose one frame/device
and produces screens that do not match the production composition.

Mobile generation is deferred until a later explicit pass. Per Stitch's official
[Device Types documentation](https://stitch.google.com/docs/learn/device-types):

- Stitch projects choose a primary design surface at creation (**App** vs
  **Web**) and keep generating screens for that mode. App mode favors vertical
  scrolling, bottom navigation, and stacked content; Web mode favors top
  navigation and multi-column grids.
- To generate mobile later, **translate instead of resizing**: create a separate
  project in the intended target mode (or follow the docs' same-project
  Preview > Device Type flow with manual frame resizing), attach the existing
  desktop screenshot as a reference image, and write a translation prompt that
  explicitly changes navigation, content priority, and grid density for the
  smaller surface.
- The Stitch SDK generation call also accepts `deviceType`
  (`DESKTOP`, `MOBILE`, `TABLET`, `AGNOSTIC`); the CI runner intentionally
  defaults its manifest plan to desktop-only for this phase. Static design
  previews may still capture mobile fixtures, but mobile Stitch generation must
  wait for explicit approval.

> ACME-UI synchronization re-checked against `83b29a9` (2026-12-31,
> superseding the `8448a17` plan pin; `contractsVersion` 3.0.0; 61 registry
> items). The restaurant-first Warm Hospitality Operations plan (evolved from
> Warm Operational SaaS), ten logical route groups, and page/view boundaries
> remain unchanged. Wasistant keeps its compact radii/theme, Plus Jakarta Sans
> and light-only contract; upstream's default radius/surface visual-coherence
> values are not adopted. `shell`/`crud` are router-neutral, `SidebarProvider`
> supports controlled state and submenu/flyout primitives, registry
> dependencies are namespaced, `header`/`navbar`/`footer` are
> configurable/honest, `public-pages` exposes localizable messages, and
> `SettingsLayout` provides controlled custom settings layout/save bar.
> Upstream theme contract/checker is covered: all 116 required tokens present;
> ink `#1E2126` on `#F7F8F4` gives 15.14:1 and official `check-theme
> --light-only` passes. `settings` default values and `dashboard` remain
> limited; consumer adapters remain as described in
> `design-system/components.md`. Prompt 0 and the final polish prompt carry the
> canonical radius/token rules.
>
> **Auth/Stitch update (2026-12-27):** the user approved a desktop-only Stitch
> sequence that designs the replacement UI with the actual ACME-UI components.
> Prompt 19 (Login) and Prompt 20 (Change password) now use the centered
> Wasistant auth composition built on ACME-UI auth primitives; the old
> split-teal Login concept is retired. The deployed ACME registry added the
> expanded `auth` block (`61cfcde`, deployed from `5cbec58`): login, register, recovery,
> reset-password, verification, and change-password modes with password
> visibility controls. Wasistant composes its own wrappers to preserve the
> existing email-bearing change-password flow and avoid unbacked remember-me
> behavior; a full ACME plan resync remains follow-up work.

---

## PROMPT 0 — Master style + shared shell

Create a new desktop web app called **Wasistant** for small hospitality
businesses. It is a WhatsApp Business AI assistant dashboard. The assistant
answers only approved FAQs in Spanish and English, captures structured requests,
and escalates to a person when needed. The current product direction is
**restaurant-first**.

Design style: **Warm Hospitality Operations** (evolved from Warm Operational
SaaS). Combine warm ivory/sage whitespace, hospitality softness, Linear
precision, and Monday status clarity. Do not use generic blue SaaS, purple
gradients, dark mode, monospace fonts, or technical jargon. AI is always marked
with a teal sparkle `✦`.

### Design system for every later screen

- Background: warm ivory/sage `#F7F8F4`.
- Cards and surfaces: white `#FFFFFF`, 12 px radius through the theme's
  `rounded-xl` token, 1 px border `#ECEAE4`, very subtle shadow. The 12 px value
  is Wasistant's semantic `--radius-xl` brand override, not an arbitrary
  `rounded-[12px]` class.
- Primary / AI: deep teal `#0F766E`; hover `#115E59`; AI soft background
  `#E6F4F1`.
- Brand-only terracotta: `#9C4737` with white foreground (hover `#833A2D`) for
  auth/brand highlights or secondary brand actions; soft pair `#F8EBE6` /
  `#8A3D2E`. `#B85C4A` is decorative-only, never normal text. Never use
  terracotta for warning, error, AI, or operational status.
- Text: `#1E2126`; muted text `#62666F`.
- Attention: amber `#D97706` with soft background `#FEF3C7` and dark amber text
  `#3F2D0B`.
- Human: indigo `#4F46E5` with soft background `#EEF2FF`.
- Success: strong green `#15803D`; destructive: `#B42318`.
- Font: Plus Jakarta Sans, with Inter/system sans-serif fallback; 14 px body. No
  editorial serif.
- Primary buttons: teal, 8 px radius (`rounded-lg`), white text. Secondary
  buttons: white with a border. Badges use an 8 px radius (`rounded-md`, not
  pill-shaped).
- Radius utilities: Checkbox uses `rounded-xs` with `--radius-xs: 0.25rem` (4
  px), controls use `rounded-lg` (8 px), badges use `rounded-md` (8 px), and
  cards use `rounded-xl` (12 px brand override). Use canonical utilities and
  semantic tokens; never substitute arbitrary `rounded-[...]` classes.

Use ACME-UI's component language: Button variants and loading states; Card
header/body/action slots; Badge status variants; FormField with accessible
labels/errors; Input/Textarea/Select/Checkbox/Switch; Alert for inline
form-level/page notices; Progress for real progress; Slider for bounded values
with the current value shown in text; accessible Tabs and ToggleGroup (filters
or single choices without a tabpanel); Sheet, Dialog, AlertDialog, and Popover
with focus management; DataState, Skeleton, Empty, and ErrorState with the
order **pending → error → empty → success**; Sidebar and Page primitives with
explicit scroll regions, and ScrollArea only for fixed-height feeds/lists.
Checkbox must use the
current canonical `rounded-xs` utility. Do not add `Kbd` or keyboard-shortcut
hints: ACME-UI's current `Kbd` uses `font-mono` and `text-xs`, which conflicts
with this product's no-monospace direction. Do not copy ACME's demo content or
generic dashboard chart.

### Global desktop shell

Use a **248 px white left sidebar** and a **64 px sticky top bar**. The main
content has a maximum width of 1280 px for standard pages, 24 px padding, and a
12-column grid where useful. Allow an optional 76 px icon rail with tooltips;
do not force icon-only navigation.

Sidebar:

- `✦ Wasistant` logo/wordmark.
- `Casa Pelícano` and `Restaurante` below it, without a business-switcher chevron.
- Primary nav: `Inicio`; `Bandeja`; `Reservas`; `Menú`; `Conocimiento`;
  `Asistente`.
- Secondary nav: `Ajustes`; account menu. Omit `Ayuda` unless a real destination
  exists.
- Prominent outline `Probar asistente` button.

Top bar:

- Current page title/breadcrumb or back button.
- Assistant status pill (`Activo`, `En pausa`, `Requiere atención`, or
  `Desconectado`) with a small status popover.
- `✦ Probar asistente` secondary button.
- `3 cambios sin publicar · Revisar` only when saved drafts are waiting for
  publication; it opens a review drawer.
- Carlos Mendoza's avatar/account menu.

Do not include a global ⌘K search, notification bell, top-bar language
switcher, or keyboard-shortcut hints. Search belongs inside Bandeja, Reservas,
Menú, and Conocimiento. Follow ACME-UI's current token-leakage guardrail in
implementation: use semantic theme tokens and canonical Tailwind utilities,
not hardcoded hex utilities or arbitrary radius/type/dimension classes.

### Desktop-only generation

Do not generate a mobile shell in this pass. Mobile generation
is deferred to a later mobile-design pass.

### Badge rules

Bandeja increments only for conversations needing a human reply. Reservas
increments only for complete requests awaiting a staff decision. Menú has no
urgent badge initially. Conocimiento has no urgent badge merely because questions
are unanswered. Inicio has no badge. A reservation request does not automatically
confirm a table, pause the assistant, or create an urgent Bandeja handoff.

### Shared mock data

Use this exact data consistently in later prompts:

- Casa Pelícano is a restaurant; operator Carlos Mendoza is owner/admin;
  timezone `America/Hermosillo`; languages ES and EN, default ES.
- Ana López: Spanish; complete reservation request for Friday 20 at 20:30 for 4
  people; status `Por confirmar`; received but not confirmed.
- Sophia Miller: English; allergy question; waiting 12 minutes; needs a human.
- Mark Davis: English; asks `Do you have parking?`; appears in Por enseñar.
- Roberto Martínez: Spanish; opening-hours question handled by the assistant.
- Lucía Ramírez: reservation `En seguimiento`; Tom Becker: `Confirmada`; Elena
  Gómez: reservation `No concretada` and a human-owned conversation about a change.
- Menu categories: Entradas, Platos fuertes, Postres, Bebidas, Infantil. Include
  dietary and allergen-review states without claiming unknown allergens are safe.
- Knowledge topics: location, hours, reservations, parking, pets, children,
  payment methods, takeout/delivery, dress code, vegetarian/vegan options, and
  groups/events, with ES/EN pairs where shown.

For static Home metrics, use only defined values such as reservation requests
received, confirmed by the team, requests outside service hours, and
conversations handled by the assistant. Do not invent resolution percentages,
hours saved, revenue recovered, or response-time metrics.

### Output for this prompt

Generate the semantic design system and the desktop shell at 1440 px only. Put a
neutral content placeholder in the main area; do not create all pages or mobile
frames yet. Annotate Button, Card, Badge, FormField, Tabs, Sheet, DataState,
Sidebar, and PageHeader. The next prompt creates Inicio.

---

## PROMPT 1 — Inicio / Home

In the same Wasistant project, with the exact shell, design system, and mock data
from Prompt 0, create only **INICIO / HOME**. Replace the neutral placeholder.

Header: `Buenos días, Carlos` and `Tu asistente atendió 24 conversaciones esta
semana.` Show the restaurant date/time in the restaurant timezone.

Use a 12-column desktop composition. Show at most one prominent conditional
alert; for this default mock there is no service problem and no incomplete setup,
so omit the alert.

1. **Necesitan una persona** comes first: Sophia Miller, EN, waiting 12 min,
   `Pregunta sobre alergia`, with `Abrir chat`.
2. **Reservas por confirmar**: Ana López, ES, waiting 3 min, `Viernes 20 · 20:30
   · 4 comensales`, `Terraza · Solicitud completa`, with `Revisar`. Below it show
   a quieter `1 solicitud incompleta · Falta fecha u hora` link for Mark Davis.
3. **Esta semana** metrics: `18 Solicitudes recibidas`, `11 Confirmadas por el
   equipo`, `6 Fuera de horario`, `24 Atendidas por el asistente`. Use plain
   metric cards, no trend arrows and no arbitrary percentages.
4. Bottom two columns: **Por enseñar · 3** with `¿Tienen opciones sin gluten? ×6`,
   `Is there a kids’ menu? ×4`, and `¿Aceptan mascotas? ×2`, each with `Enseñar`;
   and a secondary **Menú por revisar** card with `2 platillos por revisar` and
   `Revisar menú`.

Create only the desktop 1440 px version. Static mock only; do not confirm a
reservation from Inicio or generate a mobile frame.

---

## PROMPT 2 — Bandeja desktop

In the same Wasistant project and design system, create only **BANDEJA** at
1440 px. Use a three-column operational layout: 320 px conversation list,
flexible chat thread, and 300 px collapsible client context.

Column 1:

- Header `Bandeja`, search `Buscar conversación o teléfono...`.
- Filters `Todas | Requieren atención | Asistente | Conmigo`.
- Ana López, 10:14, `Por confirmar`, preview about the Friday reservation.
- Sophia Miller, 10:05, amber `Necesita atención`, allergy question.
- Roberto Martínez, 09:42, teal `✦ Asistente IA`, opening-hours answer.
- Elena Gómez, 09:15, indigo `Persona (Tú)`, human-owned conversation.

Column 2, selected Ana thread:

- Header `Ana López +52 55 1234 5678`, ES, `Por confirmar`.
- Customer: `¿Tienen disponibilidad para una mesa el viernes 20 a las 20:30 para
  4 personas?`
- AI with `✦`: `¡Hola, Ana! Puedo tomar tu solicitud. ¿A nombre de quién la
  registro?`
- Customer: `Ana López.`
- AI with `✦`: `Recibí tu solicitud: viernes 20, 20:30, 4 personas. Aún no está
  confirmada; el equipo te confirmará por este chat.`
- Bottom composer is an action bar, not a normal text box: `✦ El asistente está
  atendiendo. Tómala para responder tú.` with teal `Tomar conversación`.

Column 3:

- Ana's contact details and status dropdown `Por confirmar`.
- `DATOS CAPTURADOS`: Fecha `Viernes 20`, Hora `20:30`, Personas `4`, Nombre
  `Ana López`; footer `✓ Completo`.
- `ACTIVIDAD`: `Solicitud creada 10:15`, `Enviada a Reservas 10:15`.
- Link `Abrir en Reservas →`.
- Do not show a human-escalation card for this routine reservation request.

Static mock, Spanish UI. Preserve the exact Prompt 0 shell and colors.

---

## PROMPT 3 — Bandeja desktop states

In the same Wasistant project, create the **desktop 1440 px Bandeja human-handoff
state** for Sophia Miller. Keep the exact same three-column shell as Prompt 2
(320 px conversation list, flexible chat thread, 300 px context panel); do not
generate a mobile frame.

- In the list, Sophia Miller is selected with the amber `Necesita atención` badge.
- In the thread, show an English allergy question and the assistant's clear
  escalation reply: the assistant does not guess whether a dish is safe and says
  a person will confirm.
- Replace the AI-only composer with a staff takeover state: a clear banner that
  the conversation needs a person, an enabled message input, and `Enviar` plus a
  secondary `Devolver al asistente` action where appropriate.
- In the context panel, show the customer's language, the allergy topic, and
  the captured reservation details if present, without claiming a table is
  confirmed.

Static mock only; preserve the desktop shell and do not show mobile bottom tabs.

---

## PROMPT 4 — Reservas list + detail

In the same Wasistant project, create **RESERVAS** as a master-detail page, not a
second inbox. Use stable route semantics `/app/leads` for the later implementation,
but do not create a separate Customers page.

Left column:

- Header `Reservas`, tabs `Por confirmar | Todas`, and a `Lista | Tablero` toggle
  with `Todas` selected.
- Search and status filters, plus a `Por confirmar (1)` summary link.
- Ana López — `Por confirmar` — `Viernes 20 · 20:30 · 4 comensales`.
- Lucía Ramírez — `En seguimiento` — `Sábado 21 · 14:00 · 2 comensales`.
- Tom Becker — `Confirmada` — `Domingo 22 · 13:30 · 2 comensales`.
- A separate, quieter incomplete-request row for Mark Davis: `Falta fecha u hora`
  with an amber chip; it is not mixed into the ready-for-review queue.

Right detail for Ana:

- Header `Ana López`, `Por confirmar`, phone/language, and `Abrir conversación`.
- `SOLICITUD`: Fecha, Hora, Personas, Nombre, Área `Terraza`.
- `ACTIVIDAD`: captured by assistant, sent to Reservas, awaiting staff review.
- Staff actions: `Confirmar`, `Proponer otra hora`, `Sin lugar`.
- A note that confirmation happens here, not from Inicio.

Create only the desktop 1440 px version. Keep incomplete requests separate and
quieter. Static mock; do not generate a mobile frame.

---

## PROMPT 5 — Reservas board

In the same Wasistant project, create only the **Reservas board view** at 1440 px.
Use the same shell and the `Lista | Tablero` toggle with Tablero selected.

Show four status columns:

- `Por confirmar (1)`: Ana López only.
- `En seguimiento (1)`: Lucía Ramírez.
- `Confirmada (1)`: Tom Becker with a green check.
- `No concretada (1)`: Elena Gómez, a compact lost-request card.

Below the board, show a separate quieter incomplete-request link for Mark Davis:
`1 solicitud incompleta · Falta fecha u hora`. Do not mix incomplete requests
into the ready-for-confirmation column.

Cards show customer, requested date/time, party size, and area when supplied.
Use a minimal Monday/Trello-like drag-and-drop visual style, but this is a static
mock. Clicking a card opens the detail from Prompt 4; do not put a direct
`Confirmar` action on Inicio or make the board a second conversation inbox.
Keep this view desktop-only at 1440 px.

---

## PROMPT 6 — Menú / Catalog

In the same Wasistant project, create **MENÚ / CATALOG** at 1440 px only.
Use the stable logical route `/app/catalog` for the later implementation.

Desktop composition:

- Header `Menú`, `Agregar platillo` primary action, search, and category filters.
- Category navigation: Entradas, Platos fuertes, Postres, Bebidas, Infantil.
- Dish list/cards with name, description, price, availability, service period,
  dietary tags, and review state.
- Example dishes: `Mole pelícano` with `Alérgenos: frutos secos · revisión
  pendiente`; `Ensalada de temporada` with `Vegetariano · alérgenos revisados`.
- A dish editor panel with name, description, category, price, service period,
  dietary tags, allergen list, `Alérgenos revisados`, `Disponible`, and `Vigente
  hasta`.

Explain in the UI that an empty allergen list means `Desconocido`, not `Sin
alérgenos`. Allergy safety questions go to a person. Do not show a menu import
button because import is not implemented. Include empty/skipped catalog and
loading/error/empty states in the spec. Static mock only.

---

## PROMPT 7 — Conocimiento + bilingual editor

In the same Wasistant project, create **CONOCIMIENTO** at 1440 px only.
Use a master-detail layout with local tabs `Preguntas | Información y políticas |
Por enseñar`; Preguntas is selected for this prompt.

Left column:

- `Respuestas 48` and search/filter controls.
- Groups: `UBICACIÓN Y HORARIOS`, `RESERVAS`, `MENÚ`, `SERVICIOS Y POLÍTICAS`.
- Items include `¿Tienen estacionamiento? ES EN · Publicada`,
  `¿Aceptan reservas? ES EN · Publicada`, and `Menú (borrador) ES · Borrador`.

Right editor for `¿Tienen estacionamiento?`:

- Header with green `Publicada` badge and category `Ubicación y horarios`.
- Two side-by-side panels: `🇲🇽 Español` and `🇺🇸 English`.
- ES question `¿Tienen estacionamiento?`; ES answer `Tenemos estacionamiento
  propio.`
- EN question `Do you have parking?`; EN answer `We have our own parking lot.`
- A small teal `✦ Traducir` suggestion button; translation is not automatically
  approved.
- Inline test card: input `puedo estacionarme?` and AI result with source
  `¿Tienen estacionamiento? ✓`.
- Bottom actions: `Archivar`, `Guardar borrador`, `Publicar`.

Show published/draft/missing-translation states and preserve the Prompt 0 shell.
Static mock only.

---

## PROMPT 8 — Por Enseñar + Información y políticas

In the same Wasistant project, create the **Por enseñar** tab of Conocimiento and
the **Información y políticas** tab as two clearly labeled views of the same
page, not separate sidebar destinations.

Por Enseñar:

- Header `Preguntas sin respuesta` and subtitle `Tu asistente no supo responder
  esto. Enséñale una vez y lo sabrá siempre.`
- Period filter `7d | 30d | 90d`.
- Grouped cards: `¿Tienen opciones sin gluten? ×6`, `Is there a kids’ menu? ×4`,
  `¿Aceptan mascotas? ×2`, `¿Puedo pagar con tarjeta? ×2`.
- Each has examples, last-seen time, and `Enseñar`; selecting it prefills the
  knowledge editor without automatically saving.

Información y políticas:

- Structured editing for address/map link, service-block hours, reservation
  policy, cancellation, pets, children, payment methods, parking, and seating.
- Show ES/EN answer previews and draft/missing-information states.
- Opening hours belong here; timezone remains in Ajustes. Do not duplicate those
  forms.

Create the desktop 1440 px composition with the same warm cards and clear status
badges. Static mock only; do not generate a mobile frame.

---

## PROMPT 9 — Asistente configuration + live preview

In the same Wasistant project, create **ASISTENTE CONFIGURATION** at 1440 px
only. Use an internal subnav, center form, and right live phone preview.

Internal subnav: `Personalidad`, `Reservas`, `Atención humana`, `Si no sabe`.
Personalidad is selected for this screen. Group the older `Qué hace` and `Datos
que pide` concepts under `Reservas` rather than creating duplicate forms or
additional top-level tabs.

Center form:

- Large `Asistente activo` switch.
- Tone cards: `Amigable 😊`, `Profesional`, `Breve y directo`, each with a sample
  message; Amigable selected.
- Response length control labeled `Corto — Detallado`, with medium selected.
- Languages `✓ ES ✓ EN`; default `Español`.
- `Reservas` section confirming required fields: Fecha, Hora, Personas, Nombre;
  optional seating/occasion/notes can be enabled without interrogating the customer.
- `Atención humana` plain-language safety rules; restaurant safety escalations
  are locked in V1.
- `Si no sabe`: fallback to a person with a clear explanation.

Right phone mockup:

- WhatsApp-style Casa Pelícano chat.
- Customer: `hola, ¿qué horario tienen?`
- AI with `✦`: a friendly Spanish hours answer followed by the approved schedule.
- Metadata chips: `borrador`, `idioma ES`, `fuente: Horarios`.

Show draft/published configuration source and do not imply that changing a draft
activates the live assistant. Static mock only.

---

## PROMPT 10 — Probar asistente simulator

In the same Wasistant project, create **PROBAR ASISTENTE** at desktop 1440 px as
a right slide-over sheet around 480 px over a dimmed Bandeja background. This is
not a real WhatsApp conversation; do not generate a mobile frame.

Header: `Probar asistente`, `Borrador | Publicado` selector with Borrador selected,
and `Reiniciar`.

Chat scenario:

- User: `Do you have parking for guests?`
- AI with `✦`: `Yes, we have our own parking lot.`
- Metadata analysis card: `Idioma detectado: EN`, `Intención: estacionamiento`,
  `Tipo: respuesta de conocimiento`, `¿Atención humana? No`, `Fuentes:
  Estacionamiento ✓`, `Datos de lead: no aplica`.

Include one-click scenarios for hours, vegetarian options, a reservation request,
and an allergy question. For the reservation scenario, show captured date/time/
party size and missing name; for the allergy scenario, show a high-priority human
escalation. Include a warning banner when the assistant is inactive or
WhatsApp is disconnected. Never send a real message.

Static mock with accessible sheet focus/close behavior.

---

## PROMPT 11 — Onboarding step 1: Tu negocio

In the same Wasistant design system, create **ONBOARDING STEP 1 — TU NEGOCIO** as
a focused desktop full-screen experience **without the operational sidebar**, at
1440 px only.

Header: `✦ Wasistant`, `Casa Pelícano`, `Paso 1 de 7 · Tu negocio`, progress bar,
autosave indicator `Guardado automáticamente ✓`, and `Salir y continuar después`.

Left form:

- Large question `¿Qué tipo de negocio tienes?`
- Selectable cards: `🍽️ Restaurante` selected; `🏠 Renta vacacional` and `🚣
  Tours y actividades` visibly disabled as `Próximamente`; `✨ Otro negocio` only
  if a real generic pack exists, otherwise omit it.
- Subtitle `Precargamos preguntas, datos a pedir y tono ideal para ti.`
- Fields: business name, address, timezone, currency, available languages, and
  default language.

Right: the same live phone preview showing the Casa Pelícano assistant greeting.
Bottom actions: `Atrás` disabled, `Continuar` teal, autosave note. Selecting a
vertical creates editable draft copies; it does not publish anything. Do not
generate a mobile frame.

---

## PROMPT 12 — Onboarding step 2: Horarios y reglas

In the same focused onboarding project, create **STEP 2 — HORARIOS Y REGLAS** at
1440 px only. Keep the header, progress, autosave, exit, and live preview from
Prompt 11; update the step to `Paso 2 de 7`.

Form:

- Service blocks `Desayuno`, `Comida`, `Cena`, with enable switches.
- For each enabled block: weekdays, opening/closing times, holiday closures, and
  last-seating/reservation offset.
- Suggested `Comida: lunes a domingo, 13:00–17:00` and `Cena: lunes a sábado,
  18:00–23:00`; owner must explicitly confirm.
- Support overnight service without rejecting a closing time earlier than the
  opening time.
- Required reservation policy cards: `Recomendamos reservar`, `Solo con reserva`,
  `Solo por orden de llegada`.
- Progressively reveal optional policies: grace period, cancellation, pets,
  children, dress code, takeout/delivery, parking, and payment methods.

Live preview summarizes the confirmed hours and reservation message. If
`Solo por orden de llegada` is selected, hide reservation-capture configuration
and do not create a reservation queue. Optional unanswered policies remain drafts.
Bottom actions preserve entered data; `Continuar` saves a draft, not publication.

---

## PROMPT 13 — Onboarding step 3: Tu menú

In the same focused onboarding project, create **STEP 3 — TU MENÚ** at 1440 px
only. Update the progress to `Paso 3 de 7` and retain the shell/preview.

Form:

- Explain that the catalog is part of V1 but filling it in the first session is
  optional.
- Category creation and dish fields: name, description, price, availability,
  service period, dietary tags, allergen review, and seasonal review date.
- Two clear choices: `Agregar platillos ahora` and `Agregarlos después`.
- An empty allergen list is labeled `Desconocido`, never `Sin alérgenos`.
- Do not display a fake text/PDF/photo import button.

The right preview shows a menu/hours answer using only confirmed data. This step
can be skipped; an empty catalog does not block the rest of onboarding, but menu
answers that depend on missing data remain drafts or go to a person. Include
`Atrás`, `Continuar`, and autosave/exit behavior.

---

## PROMPT 14 — Onboarding step 4: Revisa lo que sabe

In the same focused onboarding project, create **STEP 4 — REVISA LO QUE SABE** at
1440 px only. Update progress to `Paso 4 de 7`.

Show two groups:

- **Respuestas esenciales:** location, opening hours, reservations, generated
  from confirmed structured information.
- **Respuestas sugeridas:** menu/recommendations, vegetarian/vegan options,
  parking, pets, children, payment methods, takeout/delivery, groups/events, and
  dress code.

Each row has a clear state: `✓ Lista para publicar`, `◐ Borrador — falta
información`, or `⚠ Falta traducción al inglés`. Show ES and EN versions side by
side. AI translation is a suggestion, not automatic approval.

Explain the ownership distinction in plain language: the platform maintains the
pack's suggested content; the restaurant owner/admin reviews and approves the
business-specific content. Advancing saves drafts only; nothing goes live yet.
Retain the live preview and bottom navigation.

---

## PROMPT 15 — Onboarding step 5: Cómo responderá

In the same focused onboarding project, create **STEP 5 — CÓMO RESPONDERÁ** at
1440 px only. Update progress to `Paso 5 de 7`.

Form sections:

- Personality: friendly/professional/brief tone cards with sample messages.
- Response length: short, medium, detailed.
- Default language and fallback when the assistant does not know.
- Reservation capture: required date, time, party size, and name; optional
  seating preference, occasion, and notes.
- Exact preview flow: `¿Para qué día?`, `¿A qué hora?`, `¿Cuántas personas
  serán?`, `¿A nombre de quién la registro?`.
- Completion message: `Recibí tu solicitud ... Aún no está confirmada; el equipo
  te responderá por este chat.`
- Human attention in plain language: allergies/food safety, illness/complaints,
  changes to an existing reservation, explicit requests for a person, large
  groups, and system errors. Restaurant safety escalations cannot be disabled in
  V1.

Keep webhooks, JSON, retention, and other advanced settings out of this step;
they belong in Ajustes. The phone preview reflects the current draft. Bottom
actions save drafts and preserve data.

---

## PROMPT 16 — Onboarding step 6: Pruébalo

In the same focused onboarding project, create **STEP 6 — PRUÉBALO** at 1440 px
only. Update progress to `Paso 6 de 7`.

Embed the safe simulator using the **draft configuration**. No real WhatsApp
messages are sent. Offer one-click scenarios:

- `¿Cuál es su horario?`
- `Do you have vegetarian options?`
- `Table for 4 tomorrow at 8pm`
- `I'm allergic to nuts. Is this dish safe?`

For each response show language detected, intent, knowledge/catalog source, lead
fields captured or missing, whether human attention would trigger, and any
inactive/disconnected warning. The reservation scenario must end with `solicitud
recibida, no confirmada`; the allergy scenario must escalate to a person.

A bad answer links directly to `Editar horarios`, `Editar conocimiento`, or
`Revisar comportamiento`. Require only the lightweight reservation smoke test,
not the platform's entire safety QA suite. Keep the focused desktop header, live preview,
autosave, and bottom actions. Do not generate a mobile frame.

---

## PROMPT 17 — Onboarding step 7: Revisa, conecta y publica

In the same focused onboarding project, create **STEP 7 — REVISA, CONECTA Y
PUBLICA** at 1440 px only. Update progress to `Paso 7 de 7`.

Review summary with edit links for business information/timezone, confirmed
hours, reservation policy, ready versus draft FAQs, menu items, reservation
capture/escalation behavior, latest simulator result, and real WhatsApp status.

Show readiness checks and clearly separate three milestones:

1. Setup complete.
2. Configuration published.
3. Assistant live.

Contextual primary actions:

- Missing required information: `Guardar y salir` with blockers listed.
- Ready but WhatsApp not connected: `Guardar y conectar después`.
- Ready and connected: `Publicar y activar asistente` only when the real
  operation supports it.
- Already published, connected, but inactive: `Activar asistente`.

WhatsApp connection is manual/concierge in V1; never show a simulated connected
state. Optional incomplete FAQs remain unpublished and do not block publication.

Include three distinct completion states: **live**, **ready but not connected**,
and **saved incomplete**. Each has the correct next action and does not repeat
the same success message. Static mock only.

---

## PROMPT 18 — Ajustes

In the same Wasistant project, create **AJUSTES** at 1440 px only using the
standard application shell. This page has a second settings nav; those sections
are local views, not additional sidebar children.

Settings nav: `Negocio`, `WhatsApp`, `Avisos`, `Integraciones`, `Estado del
servicio`, `Cuenta`, `Avanzado`. Negocio is selected for this screen.

Negocio form:

- Business name `Casa Pelícano`.
- Address and map link.
- Timezone dropdown `America/Hermosillo`.
- Currency and default language references without duplicating their editors.
- `Guardar conversaciones durante: 90 días`.
- Primary `Guardar cambios` and a clear saved/dirty state.

Show the other sections as real navigation destinations with their own content
when the same prompt is used to generate them: WhatsApp connection/health,
owner alerts, integrations, service status, account/legal links, and advanced
settings. Do not show fake integrations or a simulated WhatsApp connection.
Opening hours belong in Conocimiento → Información y políticas; timezone and
channel configuration belong here. Preserve the protected legal-content link and
account menu. Static mock only.

---

## PROMPT 19 — Login

In the same Wasistant project and design system, create **LOGIN** at 1440 px only,
outside the operational sidebar. Use the centered ACME-UI `AuthBlock` login page
that the product actually renders; do not create a split-screen brand panel or a
mobile frame.

- Warm canvas with a centered `max-w-sm` white Card (12 px theme radius) and the
  `✦ Wasistant` brand lockup above it.
- Card title `Iniciar sesión`, short description, Email field, Contraseña field
  with accessible password visibility action, and a full-width teal `Entrar`
  button with pending/loading state.
- A form-level destructive Alert for credential, rate-limit, or connection
  errors; field errors use accessible form-field wiring.
- Privacy, Terms, and Data-rights links below the card as legal text.

Do not include a forgot-password link, registration link, or OAuth buttons that
are not part of the current flow. Do not show the operational sidebar or invent
demo credentials beyond the real prefilled mock. Keep semantic theme tokens and
ACME-UI component radii/utilities consistent.

---

## PROMPT 20 — Change password

In the same Wasistant project, create **CAMBIAR CONTRASEÑA** at 1440 px only,
outside the operational sidebar. This is a separate auth event, not an onboarding
step, and uses the same centered ACME-UI auth page composition as Login. Do not
generate a mobile frame.

- Warm canvas with a centered `max-w-sm` white Card and the `✦ Wasistant` brand
  lockup above it.
- Title `Cambia tu contraseña` with short description.
- Email field (prefilled from the current session/query when available),
  Contraseña actual, Contraseña nueva, and Confirmar contraseña. All password
  fields use accessible labels and password visibility controls.
- Client-side validation for confirmation mismatch and minimum requirements,
  pending/loading submit state, and a form-level destructive Alert for errors.
- Primary button `Guardar contraseña`. Do not show a secondary destination link
  unless a safe destination exists in the real flow.

Never autosave password fields. A later password reset must not restart
onboarding. Keep semantic theme tokens, compact ACME radii, and accessible focus
consistent with Login. Static mock only.

---

## PROMPT 21 — Shared overlays: publish review + status popover

In the same Wasistant project, create the two shared overlays used across the
app, at desktop 1440 px only:

1. **Publish review drawer:** title `Cambios sin publicar`, a concise list of
   saved changes, configuration source/version, and one explicit
   `Publicar cambios` action. Ordinary unsaved form edits do not increment the
   counter. Publication and activation remain separate milestones.
2. **Assistant status popover:** current status, WhatsApp connection state, last
   success/failure where available, suggested action, and a link to service
   health. Never display a fake connected state.

Use ACME-UI Sheet/Popover behavior: focus management, Escape/close behavior,
and readable scrim at desktop size. These are reusable overlays, not new routes;
do not generate mobile frames.

---

## Final polish prompt

After all screens are generated, use this prompt on any screen that drifts:

```text
Fix this screen to match the Wasistant design system exactly: warm #F7F8F4
background, white cards with #ECEAE4 borders, teal #0F766E primary actions,
brand-only terracotta #9C4737 accents (never status/warning/error/AI; #B85C4A
decorative-only), Plus Jakarta Sans, the same 248px labeled sidebar and 64px top
bar, no dark mode, no purple gradients, no monospace, and Spanish UI with
informal tú. Keep AI marked with a teal sparkle. Use semantic theme tokens and
canonical utilities: rounded-xl for the theme's 12px card radius, rounded-lg
for 8px controls, rounded-md for 8px badges, and rounded-xs for 4px Checkbox. Do
not use arbitrary rounded-[...], text-[...], or dimension classes; do not add
Kbd or global ⌘K.
Preserve accessible focus, keyboard behavior, and pending/error/empty/success
states. Do not invent features, metrics, connections, or confirmed reservations.
```
