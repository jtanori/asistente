---
name: "Wasistant — Visual Direction 01: Warm Coral"
description: "Visual direction exploration 01 (Warm Coral) for the Wasistant dashboard audit; light-only, ACME-UI-compatible semantic tokens, Plus Jakarta Sans, compact radii, shared layout with distinct warm hospitality color/surface treatment."
---

# Wasistant — Visual Direction 01: Warm Coral

## 1. Product and direction

Wasistant is a WhatsApp Business AI assistant dashboard for small tourism and
hospitality businesses. The mock tenant is **Casa Pelícano** (restaurant) and
the operator is **Carlos Mendoza** (owner/admin). UI copy is Latin American
Spanish with informal “tú”, except English customer messages and English
knowledge content.

Direction 01 — **Warm Coral** borrows the warmth and restraint of hospitality-first consumer brands without copying their interface. Coral is the recognizable brand/highlight accent; a darker burnt orange carries primary actions so white button text remains WCAG AA. Warm stone navigation, a white header, white content surfaces and a warm off-white workspace create clear functional layers with calm, human energy.

- Keep the shared v2 information architecture, hierarchy and component patterns; this exploration changes **visual direction, palette, surfaces and shell treatment**, not page structure.
- Light-only; no dark mode (except the charcoal sidebar in direction 03, which is still a light interface), no purple gradients, glassmorphism, monospace UI text, or decorative blobs.
- AI is always identified with `✦`. Coral/burnt orange is brand/action, never success/warning/error/AI-status replacement.
- All token/component decisions must remain compatible with ACME-UI. Production values live in `packages/ui/src/theme.css` through the shared theme contract and parity gate; this file is the Stitch design source for the same semantic roles. Do not add page-local colors or arbitrary radius utilities.

## 2. Color and surface system

### 2.1 Brand and neutrals (ACME-compatible role values)

| Semantic role | Value | Use |
| --- | --- | --- |
| Application workspace | `#F7F5F2` | Main workspace canvas behind content |
| Navigation surface | `#F3EEE8` | Sidebar / persistent navigation surface |
| Header surface | `#FFFFFF` | 64 px global application header |
| Content surface | `#FFFFFF` | Primary work areas, panels, inputs, rows |
| Elevated surface | `#FFFFFF` | Dialogs, dropdowns, floating menus with stronger shadow |
| Subtle surface | `#F3EEE8` | Rails, grouped rows, secondary toolbars/secondary panels |
| Selected surface | `#FCE5DC` | Selected list row/card/interactive tint |
| Brand coral accent | `#F06443` / `#FFE9E2` | Brand highlights, focus accents, active indicators; never white-text body background |
| Primary / action | `#B83C1D` | Primary buttons, links, key actions (accessible with white text) |
| Primary dark / hover | `#9A3412` / `#8A3318` | Primary hover/pressed, active icon/label |
| AI soft surface | `#FFF0EA` / ink `#8A3318` | Assistant message bubbles, AI metadata, soft accents |
| Primary text | `#292522` | Primary headings/body text; navigation foreground on light surfaces |
| Muted text | `#6B625C` | Metadata, descriptions, secondary copy |
| Border | `#E4DAD2` | Structural borders and dividers |
| Strong border | `#D4C7BC` | Selected/emphasized boundaries, inputs |
| Navigation foreground | `#292522` | Sidebar labels/icons on navigation surface |
| Navigation muted | `#6B625C` | Inactive sidebar labels/icons/captions |
| Navigation selected | `#FCE5DC` / `#8A3318` | Active sidebar item surface and text |
| Navigation border | `#E4DAD2` | Sidebar right border / internal dividers |
| Header foreground | `#292522` | Header title/control text |
| Selected foreground | `#8A3318` | Text/icon on selected content surface |

Semantic utility/token names for generated UI: `canvas`/`workspace`, `on-canvas`, `nav`/`nav-surface`, `on-nav`, `nav-muted`, `nav-selected`, `on-nav-selected`, `nav-border`, `header`, `on-header`, `surface`, `on-surface`, `subtle`, `selected`, `on-selected`, `border-subtle`, `border-strong`, `muted`, `primary`, `on-primary`, `primary-hover`/`primary-dark`, `ai-soft`, `on-ai-soft`, `brand-coral`, `brand-coral-soft`, `on-brand-coral-soft`, `amber`/`warning`, `amber-soft`/`warning-soft`, `on-amber-soft`/`on-warning-soft`, `indigo`/`human`, `indigo-soft`/`human-soft`, `on-indigo-soft`/`on-human-soft`, `info`, `info-soft`, `on-info-soft`, `success`, `success-soft`, `on-success-soft`, `destructive`, `destructive-soft`, `on-destructive-soft`. Use these semantic names rather than raw color values in generated screens.

### 2.2 Semantic status colors

| Role | Ink / solid | Soft surface | Use |
| --- | --- | --- | --- |
| Success | `#15803D` | `#DDF3E4` / ink `#136F36` | Confirmed, completed, available, approved |
| Warning / attention | `#B45309` | `#FEF3C7` / ink `#5A3B00` | Pending, incomplete, human attention, draft |
| Critical / destructive | `#B42318` | `#FDE8E6` / ink `#991B1B` | Failed, rejected, destructive, requires review |
| Information | `#1D4ED8` | `#E8EEFF` / ink `#1E40AF` | Neutral informational callouts |
| Assistant / AI | `#B83C1D` | `#FFF0EA` / ink `#8A3318` | Assistant-generated content and identity |
| Human ownership | `#4338CA` | `#EEF2FF` / ink `#3730A3` | Human-owned/handoff conversations |

Brand coral/orange and primary action are brand/action roles, **not** success, warning or error semantics. Teal is not the dominant brand color in this direction. All pairs above meet WCAG AA for normal text (primary action passes at 5.67:1 or better with white text); any future adjustment must pass the ACME theme contrast/parity checks before use.

## 3. Typography

Font family: **Plus Jakarta Sans** (fallback Inter, system sans). Keep this for
the direction; do not change font tokens without an explicit theme decision.

| Role | Size / line-height / weight | Use |
| --- | --- | --- |
| Display | 30 / 38 / 600 | Major page titles and command-center headline |
| Heading 1 | 24 / 32 / 600 | Primary page/section headings |
| Heading 2 | 19 / 26 / 600 | Detail sections and major panels |
| Heading 3 | 15 / 22 / 600 | Item titles, row names, card titles |
| Body | 14 / 20 / 400 | Main content, messages, form values |
| Secondary | 13 / 18 / 400 | Supporting descriptions and hints |
| Caption / metadata | 12 / 16 / 500 | Labels, timestamps, status metadata |
| Overline | 11 / 14 / 600 | Short category/section labels, uppercase tracking |

Use weight, spacing, position and contrast together. Do not make metadata so
pale it fails readability. Use tabular numerals for counts, prices and dates.

## 4. Spacing, radius, elevation

- Base spacing unit **4 px**: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Page padding: 24 px desktop; section gaps 24–32 px; card/panel padding 16–24 px;
  form field gap 16 px; list row padding 12–16 px; toolbar gap 12 px.
- Density modes: **Comfortable** (forms, settings, customer detail),
  **Standard** (dashboard, management, help), **Compact** (conversation lists,
  catalog list rows, high-volume lists).
- Radius stays on the **ACME compact scale**: `xs 4px`, `sm 6px`, `md 8px`,
  `lg 8px`, `xl 12px`, `DEFAULT 8px`.
  - Checkbox 4 px; buttons/inputs 8 px; badges 8 px (not pill); compact cards
    8–10 px via approved theme token only; major panels 12 px; dialogs 12 px
    with approved overlay tokens. Do not introduce arbitrary 10/16/pill values
    outside the ACME theme contract.
- Shadows: minimal `sm` for subtle card lift, `md` for popovers/dropdowns, `lg`
  for dialogs. Most grouping uses surface contrast + 1 px border.

## 5. Shared application shell

### Sidebar (248 px expanded, warm stone navigation surface `#F3EEE8`, right border `#E4DAD2`)

- Brand block with a burnt-orange rounded-square `W` mark (`#B83C1D` with white `W`), **Casa Pelícano** semibold in warm charcoal and **Wasistant** caption in muted warm neutral. No fake tenant switcher.
- Exact nav order: **Inicio**, **Bandeja**, **Clientes**, **Catálogo**, **Conocimiento** (Preguntas, Traducciones ES/EN, Por enseñar, Información y políticas), **Asistente** (Personalidad, Reservas, Atención humana, Si no sabe), **Ayuda**, **Ajustes** (Sistema, Contenido legal).
- Parent items have icon left, **left-aligned label**, chevron right. Flat and parent labels align on the same left rhythm. Never center parent labels.
- Active flat item and active submenu item use the coral-tinted selected surface `#FCE5DC`, a 3 px coral `#F06443` left accent, brand-dark `#8A3318` icon/label and semibold text. Submenu items sit under a subtle vertical guide. Inactive labels use warm charcoal/muted ink; hover uses a soft warm surface; icons are consistently weighted.
- Expand only the group for the current screen. Do not add fake badges or sidebar action buttons.

### Top application header (64 px, sticky white header `#FFFFFF`, bottom border `#E4DAD2`)

- Left: sidebar toggle, vertical separator, current section title in warm charcoal semibold.
- Right: explicit health pill `Asistente activo` with green dot (or `Requiere atención` / `Sin conexión` / `No se pudo verificar`); account menu trigger as a clearly defined white control with border/hover/focus, initials avatar, `Carlos Mendoza`, chevron.
- Do not use the ambiguous label `Activo` alone. Do not add global search, notification bell, topbar language switcher, shortcut hints, or fake publish drawer.

### Surface hierarchy

- Application workspace `#F7F5F2`; sidebar `#F3EEE8`; header `#FFFFFF`; primary cards/content `#FFFFFF`; secondary panels `#F3EEE8`; interactive selection coral tint `#FCE5DC`; primary action burnt orange `#B83C1D`; borders warm neutral `#E4DAD2`/`#D4C7BC`.
- Sidebar, header, workspace and cards must be distinguishable without shadows everywhere; use borders for structure and shadows only for actual elevation.

## 6. Component and status families

### Actions and forms

- Buttons: primary (burnt-orange solid, single main action), secondary (important
  alternative), outline/ghost (tertiary utility), destructive (red, only for
  removal/rejection/irreversible actions). Heights 32/36/40 px; icon gap 8 px;
  visible focus ring; disabled and loading states; no equal-weight action rows.
- Inputs/selects/textareas: 36–40 px, white surface, border, 8 px radius,
  label 13/600, hint 12/400, error text + border + icon with accessible
  association. Checkbox 4 px radius; switches for editable capabilities; clear
  on/off labels; disabled/unavailable explanations.
- Search/filter toolbars are distinct surfaces from content; keep filters on one
  line where width permits using horizontally scrollable compact chips or a
  grouped dropdown, not arbitrary wrapping. Selection-dependent bulk bars appear
  only when selection exists.

### Content treatments

1. **Primary workspace:** structured content in the work area without wrapping
   every sentence in a card (conversation thread, editor, detail form).
2. **Grouped panels:** cards/panels only for genuinely related groups (reservation
   record, summary panel, preview); major panels use 12 px radius.
3. **Supporting information:** inline metadata, dividers, compact rows, contextual
   labels; selected list rows use stronger selected surface + left accent;
   attention rows use amber tint + accent and a clear status.

### Status families (do not mix semantics)

- **OperationalStatusBadge** for stable business/runtime states: customer
  lifecycle (`Nuevo`, `Contactado`, `Convertido`, `Perdido`), availability
  (`Disponible`, `No disponible`), publication of knowledge (`Publicada`,
  `Borrador`, `Archivada`), translation completeness (`ES / EN`, `Solo ES`,
  `Falta traducción (EN)`).
- **AttentionBanner / warning callout** for operational attention:
  `Requiere atención`, `Solicitud recibida, no confirmada`, `Faltan datos`,
  `Alérgenos sin revisar`. Never render these as ordinary equal-weight pills.
- **Inline ownership indicator** for conversation state: brand-action dot `Asistente`,
  amber dot/badge `Espera atención`, indigo dot `La atiende una persona`.
- **Configuration status family:** `ConfigurationStatusBadge`,
  `VersionStatusHeader`, `VersionDiffSummary`, `PublishReviewPanel`,
  `UnsavedChangesBar`, `ValidationMessage`. Production is green/brand-accented
  `Producción · v3`; draft is amber `Borrador v4 · No publicado`; unsaved is
  amber/outline `Cambios sin guardar`; publish failure is critical red. Saving
  draft never looks like publishing.
- **SystemHealthIndicator** separates assistant runtime, WhatsApp channel, and
  system services; do not collapse all into one green dot.

### Catalog semantics

Separate **allergen declaration** (`Alérgenos declarados: …`,
`Sin alérgenos declarados`, `Información incompleta`) from **review status**
(`Revisada` success, `Pendiente de revisión` warning, `Requiere revisión`
critical). Never equate “sin alérgenos declarados” with “sin alérgenos” or
allow unreviewed information to look verified. Never claim a dish is
allergen-free.

### Configuration lifecycle

Use one shared lifecycle everywhere publishable configuration exists:
**Production published** → **saved draft unpublished** → **editor unsaved
changes**. Show what version serves customers, what changes are waiting, whether
tests use saved draft vs published, and validation before publishing. The
contextual bottom unsaved bar appears only when dirty. Diff summary names
changed sections and counts, not just a container title.

### Help and contextual help

- Help Center home: prominent search, grouped categories (Primeros pasos;
  Conocimiento y respuestas; Comportamiento del asistente; Operación y atención
  humana; WhatsApp e integraciones; Cuenta y administración; Validación y
  resolución de problemas), recommended guides, direct product links.
- Article layout: breadcrumbs, category nav, title/meta (updated/reading time),
  introduction, numbered steps, callouts, next step, related articles, primary
  product action. Retain disclaimer that guides do not replace legal docs or
  live support.
- Contextual help links on complex workflows lead to relevant articles, not
  only the Help home.

## 7. Mock dataset (consistent across prompts)

- **Business:** Casa Pelícano, restaurant, timezone `America/Hermosillo`,
  languages ES (default) + EN, currency MXN; operator Carlos Mendoza (`CM`),
  owner/admin.
- **Conversations:** Sophia Miller (+1 415 555 0137, EN, peanut allergy
  question, waiting 12 min, handoff requested/`Espera atención`), Ana López
  (+52 662 555 0142, ES, complete reservation request Friday 20 at 20:30 for 4,
  vendor request received **not confirmed**, owner `Asistente`), Roberto
  Martínez (+52 662 555 0188, ES, opening hours answered), Elena Gómez
  (+52 662 555 0176, ES, human-owned change request, indigo), Mark Davis
  (+1 520 555 0119, EN, `Do you have parking?`).
- **Customers/leads:** Ana López (completeness Completa; lifecycle Nuevo;
  request Por confirmar), Lucía Ramírez (Completa; Contactado; En seguimiento),
  Tom Becker (Completa; Convertido; Confirmada), Elena Gómez (Incompleta;
  Contactado; Cambio de reserva / atención humana), Mark Davis (Incompleta;
  Nuevo; Consulta general de estacionamiento).
- **Catalog:** Guacamole tradicional (Entradas, $180 MXN, Disponible, vegano,
  sin gluten, declaration `Sin alérgenos declarados`, review `Revisada`);
  Tacos de pescado (Platos fuertes, $240 MXN, Disponible, declaration
  `Pescado`, Revisada); Enchiladas de pollo (Platos fuertes, $220 MXN,
  Disponible, declaration `Lácteos`, Revisada); Pasta Alfredo (Platos fuertes,
  $210 MXN, Disponible, declaration `Pendiente / información incompleta`,
  review `Pendiente de revisión`); Flan de vainilla (Postres, $110 MXN,
  Disponible, declaration `Lácteos, Huevo`, Revisada); Agua de horchata
  (Bebidas, $65 MXN, Disponible, declaration `Sin alérgenos declarados`,
  Revisada); Menú infantil (Infantil, $150 MXN, No disponible, declaration
  `Lácteos`, Revisada).
- **Knowledge:** ES/EN pairs: Horario, Ubicación, Cómo reservar, Métodos de pago
  (Publicada, ES/EN); Mascotas (Borrador, ES/EN); `¿Tienen estacionamiento?`
  (Borrador, Solo ES, `Falta traducción (EN)`); unanswered gaps: Mark Davis
  parking question (2 veces, EN), `¿Tienen mesa para 6?` (1 vez, ES).
- **Home numbers:** Conversaciones abiertas 4, Con el asistente 2, Clientes
  nuevos 3, Handoffs activos 1, Reservas por confirmar 1, Preguntas sin
  respuesta (30 días) 2, Borradores por publicar 2, Fallos registrados
  (histórico) 0; last event hoy 09:42, updated hace 2 min.
- **Assistant:** tone Amigable, max reply length 600, assistant enabled +
  auto-reply on, test environment label `Probando borrador guardado v4` (not
  published v3), capabilities owned by their domains rather than inside
  Personalidad; fallback Pasar a una persona.
- **Settings:** published v3, draft v4 with concrete changes (Horarios: 2
  cambios; Políticas de reserva actualizada), unsaved changes count 3;
  WhatsApp channel active with synthetic number +52 662 555 0100, last
  successful event hoy 09:41, no recent errors; business identity/localization/
  data retention grouped; local nav grouped Business/Channels/System.
- **Help:** mock Help Center with grouped categories and search; article
  `Puesta en marcha` with steps and direct link to Puesta en marcha.

## 8. Truthfulness and accessibility

- Never show dead controls, fake integrations, fake search results, or
  simulated “Connected” states. WhatsApp connection remains manual/concierge.
- Allergy/food-safety questions always escalate to a person; never claim a dish
  is allergen-free; make review status distinct from declaration.
- Reservation requests remain “solicitud recibida, no confirmada” until staff
  confirm; Inicio never offers direct confirmation.
- No in-page tab bars for Knowledge/Assistant/Settings; active sidebar submenu
  determines the page heading (Preguntas, Personalidad, Sistema, etc.).
- Preserve semantic headings, labels, AA contrast, visible 2 px focus rings,
  keyboard reachability, independent scroll regions, reduced-motion behavior,
  and accessible status announcements. Interactive targets ≥ 32 px desktop.
