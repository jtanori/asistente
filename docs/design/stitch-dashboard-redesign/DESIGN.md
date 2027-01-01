# Wasistant dashboard redesign — Stitch design specification

> **Design exploration for #312 — not implementation.** Desktop Web at 1440 px
> only. Use the existing landing-page Stitch project; never create a new project
> or overwrite landing screens.

## 1. Product and audience

Wasistant is a WhatsApp Business AI assistant dashboard for small tourism and
hospitality businesses. The product direction is **restaurant-first** with the
synthetic mock tenant **Casa Pelícano** (a neighborhood restaurant) and operator
**Carlos Mendoza** (owner/admin). UI copy is Latin American Spanish with
informal “tú,” except English customer messages and English knowledge content.
The dashboard must feel like a calm, well-organized operations workspace:
clear hierarchy, differentiated surfaces, fast scanning, and full use of the
desktop viewport without decorative clutter.

## 2. Visual system

Continue the **Warm Hospitality Operations** language from `DESIGN.md` and the
landing project, refined for the post-ACME dashboard:

- Warm ivory/sage canvas, white surfaces, teal primary actions/AI marker,
  terracotta brand-only accents, indigo for human-owned state, amber for
  attention/pending, green for success, red for destructive/error.
- Not generic blue SaaS. No purple gradients, dark mode, or monospace UI text.
- AI is always identified with a teal sparkle `✦`.
- Terracotta is brand-only and never warning/error/AI/operational status.
- Font: **Plus Jakarta Sans**, with Inter and system sans-serif fallbacks.
- Body text 14 px; compact headings with strong contrast; tabular numerals for
  operational counts.
- Radii: xs 4 px, sm/md/lg 8 px, xl 12 px. Cards use 12 px (`xl`), buttons and
  inputs 8 px, badges 8 px (not pill). Checkboxes 4 px.
- Cards: white surface, 1 px border, subtle shadow. Use a slightly tinted
  secondary surface for rails/toolbars so adjacent columns are visibly distinct.
- Focus: visible 2 px teal ring with 2 px offset. Never remove focus styles.

### Semantic color roles

| Role | Value | Use |
| --- | --- | --- |
| Canvas | `#F7F8F4` | App background |
| Surface | `#FFFFFF` | Cards, popovers, sheets, active inputs |
| Subtle surface | `#F1F3EE` / `#FBFCFA` | Column rails, secondary toolbars, grouped rows |
| Primary / AI | `#0F766E` | Primary buttons, selected nav, AI marker, links |
| Primary hover | `#115E59` | Primary hover/pressed |
| AI soft | `#E6F4F1` | AI bubbles, AI metadata, selected soft states |
| Text | `#1E2126` | Primary text |
| Muted text | `#62666F` | Secondary text and metadata |
| Border | `#ECEAE4` | Cards, dividers, column borders |
| Attention | `#D97706` / `#FEF3C7` / `#3F2D0B` | Human attention, pending/draft, warning |
| Human | `#4F46E5` / `#EEF2FF` | Human-owned/handoff context |
| Success | `#15803D` | Confirmed, available, approved, healthy |
| Destructive | `#B42318` | Errors and destructive actions |
| Brand accent | `#9C4737` / `#F8EBE6` | Brand-only highlights, never status |

## 3. Shared application shell

### Sidebar (248 px expanded, white, right border)

- Brand block: teal rounded-square mark with `W`, tenant name **Casa Pelícano**
  (semibold), caption **Wasistant** (muted). No fake tenant switcher.
- Navigation order and labels:
  - **Inicio**
  - **Bandeja**
  - **Clientes**
  - **Catálogo**
  - **Conocimiento** (collapsible parent; icon BookOpen; submenu: Preguntas,
    Traducciones ES/EN, Por enseñar, Información y políticas)
  - **Asistente** (collapsible parent; icon Sparkles; submenu: Personalidad,
    Reservas, Atención humana, Si no sabe)
  - **Ayuda**
  - **Ajustes** (collapsible parent; icon Settings; submenu: Sistema, Contenido
    legal)
- Parent items: icon at left, title **left-aligned** immediately after icon,
  chevron at far right (#310). Same horizontal rhythm as flat items. Never
  center the parent label.
- Submenu items are indented under a subtle vertical guide; active submenu item
  uses a soft teal surface (`#E6F4F1`), teal text/semibold, and a left accent.
- Active flat item uses the same soft teal surface + teal icon/text. Hover uses
  a gentle muted surface. Do not show count badges unless backed by real data
  in the screen spec; do not invent badges.
- Expand only the group relevant to the current screen; show its active
  submenu item. Keep other groups collapsed. On Inicio, flat item Inicio is
  active and collapsible groups are collapsed.
- Sidebar footer/account actions stay in the top bar account menu; no fake
  “Probar asistente” sidebar button.

### Top bar (64 px, sticky, translucent canvas, bottom border)

- Left: sidebar toggle button, vertical separator, current page title/section
  label in 14 px medium.
- Right: real health pill with status dot + label (`Activo`, `Requiere
  atención`, `Sin conexión`), then account menu trigger with initials avatar
  (`CM`), `Carlos Mendoza`, and chevron.
- No global search, notification bell, top-bar language switcher, keyboard
  shortcut hints, or fake publish/review drawer.

### Page families

- **Standard pages** (Inicio, Catálogo, Conocimiento, Asistente, Ayuda,
  Ajustes): 24 px padding, content max width ~1152 px, 12-column grid when
  useful. One page header with title, optional description, and actions.
  Active submenu item determines the page title (Preguntas, Personalidad,
  Sistema, etc.).
- **Full-height master-detail/three-column views** (Bandeja, Clientes): no
  `PageLayout` header, no exterior padding/max-width, no page scroll. The screen
  fills the viewport below the shell top bar; each column/panel scrolls
  independently. Integrate needed title/search/filters inside columns. Use
  distinct surface per column (list = subtle tinted rail, thread/center = white,
  context/detail = cool white or light tinted rail) with 1 px borders.

## 4. Mock dataset (use consistently)

- **Business:** Casa Pelícano, restaurant; timezone `America/Hermosillo`;
  languages ES (default) and EN; currency MXN.
- **Operator:** Carlos Mendoza, owner/admin, initials `CM`.
- **Conversations:**
  - **Sophia Miller**, +1 415 555 0137, EN, waiting 12 min, needs a human:
    “I have a peanut allergy—what can I eat?” Assistant asked a follow-up; handoff
    requested. Owner state `Espera atención`; urgent amber treatment.
    Selected in Bandeja.
  - **Ana López**, +52 662 555 0142, ES: complete reservation request for
    Friday 20 at 20:30, 4 people; assistant handled; lead `Nuevo`, request
    received but **not confirmed**. Owner `Asistente`.
  - **Roberto Martínez**, +52 662 555 0188, ES: asks opening hours; assistant
    answered with published knowledge. Owner `Asistente`.
  - **Elena Gómez**, +52 662 555 0176, ES: asks to change a reservation;
    human-owned conversation. Owner `La atiende una persona` (indigo).
  - **Mark Davis**, +1 520 555 0119, EN: “Do you have parking?” unanswered
    knowledge gap.
- **Leads/clientes:** Ana López (`Nuevo`, complete request, pending
  confirmation), Lucía Ramírez (`Contactado`, complete, en seguimiento), Tom
  Becker (`Convertido`, complete, confirmed), Elena Gómez (`Contactado`,
  incomplete request / human follow-up), Mark Davis (`Nuevo`, incomplete,
  question about parking).
- **Knowledge:** FAQ pairs: opening hours, location, reservation process,
  payment methods, children, pets (ES/EN). Drafts: “¿Tienen estacionamiento?”
  and one translation missing EN. Unanswered gaps: Mark Davis parking question
  (2 veces, EN) and “¿Tienen mesa para 6?” (1 vez, ES). Categories: Horarios,
  Ubicación, Reservas, Pagos, Familias, Mascotas.
- **Catalog items:** Guacamole tradicional (Entradas, $180 MXN, Disponible,
  vegano/sin gluten, alérgenos revisados); Tacos de pescado (Platos fuertes,
  $240 MXN, Disponible, alérgenos: pescado, revisados); Enchiladas de pollo
  (Platos fuertes, $220 MXN, Disponible, alérgenos: lácteos, revisados); Pasta
  Alfredo (Platos fuertes, $210 MXN, Disponible, **Alérgenos sin revisar**);
  Flan de vainilla (Postres, $110 MXN, Disponible, alérgenos: lácteos, huevo,
  revisados); Agua de horchata (Bebidas, $65 MXN, Disponible, sin alérgenos
  declarados, revisados); Menú infantil (Infantil, $150 MXN, No disponible,
  alérgenos: lácteos, revisados).
- **Home metrics (illustrative, with definitions visible):** Conversaciones
  abiertas 4; Con el asistente 2; Handoffs activos 1; Clientes nuevos 3;
  Reservas por confirmar 1; Preguntas sin respuesta (30 días) 2; Borradores por
  publicar 2; Fallos registrados (histórico) 0. Never use undefined metrics like
  “86% resueltas,” hours saved, or revenue recovered.
- **Assistant config:** assistant enabled + auto-reply on; tone `Amigable`;
  max reply length `600`; modules: Preguntas frecuentes on, Capturar clientes
  cuando pidan cotización on, Ofrecer traspaso a una persona on; fallback `Pasar
  a una persona`; recommended lead fields Nombre, Fecha, Hora, Personas.
- **Settings:** business Casa Pelícano, Restaurante, America/Hermosillo, ES/EN,
  MXN, retention 90 days; published v3, draft v4 with changes (borrador sin
  publicar); handoff webhook configured, owner alerts pending; legal docs have
  DRAFT status with placeholders pending.

## 5. Content and truthfulness rules

- Never show dead controls, fake integrations, or simulated “Connected” states.
- WhatsApp connection is manual/concierge, not simulated.
- Allergy and food-safety questions always escalate to a person; never claim a
  dish is allergen-free.
- Reservation requests say “solicitud recibida, no confirmada” until staff
  confirm; do not show confirmation directly from Inicio.
- Knowledge/Assistant/Settings have **no in-page tab bars** (#311); the sidebar
  submenu is the only navigation and the page heading matches the active item.
- Preserve semantic headings, labels, accessible contrast, visible focus, and
  keyboard-reachable independent scroll regions. Body text must meet AA
  contrast; interactive targets at least 32 px high on desktop.
