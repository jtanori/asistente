---
name: "Wasistant — Warm Coral Hospitality (Frozen)"
description: "Frozen default Wasistant dashboard system: Warm Sand rail, unified coral/terracotta brand ramp, strict three-surface hierarchy, Plus Jakarta Sans, compact ACME radii, independent semantic statuses, and Bandeja-validated contrast rules."
---

# Wasistant — Warm Coral Hospitality (Frozen)

## 1. Product and direction

Wasistant is a WhatsApp Business AI assistant dashboard for small tourism and
hospitality businesses. Mock tenant: **Casa Pelícano** (restaurant), operator
**Carlos Mendoza** (owner/admin). Latin American Spanish UI copy, English
customer messages/knowledge entries, synthetic data only.

This merged candidate synthesizes the three exploration directions and the
second design review:

- **One unified brand ramp:** warm coral/terracotta `#C84B2C` is the single
  brand/action hue; no separate brick-red CTA vs bright-coral active state.
  Hover/pressed are `#B13E22` / `#96331B`; soft fill `#FDECE7`; soft border
  `#F6C7BA`; focus ring `#B13E22`.
- **Frozen default rail:** **Warm Sand `#E9DED3`** is the default Casa Pelícano rail.
  **Soft Charcoal `#292522`** is documented only as a future optional
  High-Contrast / Ops Mode toggle, not the default. Three surfaces remain: Warm
  Sand rail, warm paper canvas `#F7F5F2`, crisp white elevated surfaces
  `#FFFFFF` with hairline borders; subtle inset `#F2EDE7`.
- **Less card nesting:** no nested bordered boxes inside summary panels; use
  spacing, single dividers and flat grouped rows.
- **Disciplined status taxonomy:** semantic success/warning/danger/info are
  fully independent from coral; at most 3 badge visual variants; one accent per
  attention row.
- **Validated on Inicio + Bandeja:** balanced grid, contrast, scannability and
  status clarity passed; final Bandeja polish applied (filter chips fit without
  clipping, severe allergy uses a danger/allergy signal, assistant ownership
  dots use Info slate/blue rather than brand coral or success green).
- Light-only (except optional Soft Charcoal rail), no purple gradients,
  glassmorphism, monospace UI text, or decorative blobs. AI is marked with `✦`.
- Plus Jakarta Sans and the **ACME compact radius scale** remain unchanged.
- Production token changes must enter through `packages/ui/src/theme.css` and
  the ACME parity/contrast gates; no page-local colors or arbitrary radius
  utilities.

## 2. Color and surface system

### 2.1 Surfaces and structural layers

| Role | Value | Use |
| --- | --- | --- |
| App canvas / workspace | `#F7F5F2` | Main background behind panels |
| Navigation rail — Warm Sand (default) | `#E9DED3` | Frozen default rail (divider `#D6C8BA`) |
| Navigation rail — Soft Charcoal (future mode only) | `#292522` | Optional future High-Contrast / Ops Mode toggle (divider `#3D3733`); not default |
| Top header | `#FFFFFF` | Sticky 64 px application bar |
| Elevated card / panel | `#FFFFFF` | Primary cards, forms, active panels, dialogs |
| Subtle inset panel | `#F2EDE7` | Read-only context rails, secondary headers, grouped rows without extra borders |
| Hover surface | `#EFE9E2` | Row, dropdown and ghost-button hover |

### 2.2 Borders and dividers

| Role | Value | Use |
| --- | --- | --- |
| Hairline border | `#E4DCD3` | 1 px card/input/table borders, header bottom edge |
| Strong border | `#CFC3B6` | Active input, secondary button outline, Bandeja column dividers |
| Rail divider | `#D6C8BA` | Group separators inside Warm Sand rail |
| Charcoal rail divider | `#3D3733` | Group separators inside Soft Charcoal rail |

### 2.3 Typography and icon colors

| Role | Value | Use |
| --- | --- | --- |
| Primary text | `#292522` | Titles, headings, primary data, active labels |
| Secondary text | `#5C544D` | Body copy, previews, table headers, inactive Warm Sand labels/icons |
| Muted / meta text | `#6B6158` | Timestamps, phone numbers, helper captions, placeholders — darkened from `#7A7067` so it passes AA on canvas/inset/hover/sand (≥4.5:1) |
| Inverse text | `#FFFFFF` | Text/icons on primary buttons and Soft Charcoal rail |
| Inverse muted | `#C7BEB5` | Inactive links/group labels on Soft Charcoal rail |

### 2.4 Unified brand ramp (brand + action)

| Role | Value | Use |
| --- | --- | --- |
| Brand solid / primary action | `#C84B2C` | Primary CTA buttons, active nav indicator bar, primary toggles; white text contrast 4.67:1 |
| Brand hover | `#B13E22` | Primary button/link hover |
| Brand pressed | `#96331B` | Pressed/active state |
| Brand soft fill | `#FDECE7` | Selected nav/submenu item, selected conversation row, subtle brand tint |
| Brand soft border | `#F6C7BA` | Subtle outline on selected containers/rows |
| Focus ring | `#B13E22` | 2 px focus outline with 2 px offset; passes 3:1 graphical contrast on all supported light surfaces (minimum 4.43:1 on Warm Sand) |
| On-brand text | `#FFFFFF` | Text/icons on Brand Solid |
| On-soft brand text | `#292522` (or `#96331B` when brand text is required) | Never use `#C84B2C` as normal text on `#FDECE7` (4.07:1 fails AA) |

### 2.5 Semantic statuses (independent from brand)

| Family | Solid / dot | Text (AA on soft/white) | Soft fill | Subtle border | Use |
| --- | --- | --- | --- | --- | --- |
| Success (live/OK) | `#1F8A5B` | `#166542` | `#EAF6F0` | `#BFE3D1` | Asistente activo, WhatsApp connected, published version, resolved |
| Warning (attention) | `#C98216` | `#8A5600` | `#FDF5E3` | `#F1D59B` | Espera atención/handoff, pending reservation, draft awaiting publish |
| Danger (error/critical) | `#C92A2A` | `#961C1C` | `#FDECEC` | `#F5C2C2` | Allergy warnings, failed webhook/integration errors, destructive actions |
| Info (system/context) | `#2B6CB0` | `#1E4E8C` | `#EBF3FB` | `#BDD7F2` | Unanswered questions count, neutral tips, assistant-handled context notes |
| Human ownership (if shown) | `#4338CA` | `#3730A3` | `#EEF2FF` | `#C7D2FE` | Human-owned conversation indicator, distinct from warning/coral |

Use semantic text colors on soft fills; do not place white text on Success
`#1F8A5B` (4.33:1) or Warning `#C98216` (3.14:1) solids. Solids/dots are for
compact indicators or large/graphical marks.

Semantic utility/token names: `canvas`/`workspace`, `on-canvas`, `nav`, `on-nav`,
`nav-muted`, `nav-selected`, `on-nav-selected`, `nav-border`, `nav-charcoal`,
`on-nav-charcoal`, `on-nav-charcoal-muted`, `nav-charcoal-border`,
`nav-charcoal-hover`, `nav-charcoal-selected`, `header`,
`on-header`, `surface`, `on-surface`, `inset`, `hover`, `selected`/`brand-soft`,
`brand-soft-border`, `border-subtle`, `border-strong`, `muted`, `primary`,
`on-primary`, `primary-hover`, `primary-pressed`, `focus-ring`, `success`,
`success-text`, `success-soft`, `warning`, `warning-text`, `warning-soft`,
`destructive`, `destructive-text`, `destructive-soft`, `info`, `info-text`,
`info-soft`, `human`, `human-text`, `human-soft`. Use these semantic names
rather than raw hex values in generated screens.

## 3. Typography

Font family: **Plus Jakarta Sans** (fallback Inter, system sans). Keep this for
the merged candidate; do not change font tokens without an explicit theme decision.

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

### Sidebar (248 px expanded) — Warm Sand default

Use **Warm Sand `#E9DED3`** as the default rail for every screen. Soft Charcoal is preserved only as a documented future User Preference toggle for High-Contrast / Ops Mode.

**Default — Warm Sand rail `#E9DED3`** (right border `#D6C8BA`):
- Brand block: unified brand solid `#C84B2C` rounded-square `W` mark with white `W`, **Casa Pelícano** semibold in Primary Text `#292522`, **Wasistant** caption in Secondary `#5C544D`. No fake tenant switcher.
- Exact nav order: **Inicio**, **Bandeja**, **Clientes**, **Catálogo**, **Conocimiento** (Preguntas, Traducciones ES/EN, Por enseñar, Información y políticas), **Asistente** (Personalidad, Reservas, Atención humana, Si no sabe), **Ayuda**, **Ajustes** (Sistema, Contenido legal).
- Parent items have icon left, **left-aligned label**, chevron right; flat and parent labels align on the same left rhythm; never center parent labels.
- Inactive items use transparent background, Secondary text `#5C544D` and consistent icons (contrast ≥5:1 on Warm Sand). Hover uses `#EFE9E2`; group separators use `#D6C8BA`.
- Active flat/submenu item only: Brand Soft Fill `#FDECE7` background, Primary Text `#292522` semibold label, 3 px Brand Solid `#C84B2C` left indicator, brand icon. Submenu sits under a subtle vertical guide. Do not give every nav item a button-like fill.
- Expand only the current group; no fake badges or sidebar buttons.

**Future optional mode only — Soft Charcoal rail `#292522`** (right border `#3D3733`; not default):
- Same brand block/nav order; brand mark `#C84B2C` with white W; tenant text `#FFFFFF`, caption `#C7BEB5`.
- Inactive labels/icons use `#C7BEB5` / white with ≥4.5:1 contrast; hover uses `#3D3733`; group separators `#3D3733`.
- Active item only: `#3D3733` surface, white semibold text, 3 px Brand Solid `#C84B2C` left indicator, brand icon. Never flood inactive items with brand fill.

### Top application header (64 px, sticky, pure white `#FFFFFF`, bottom border `#E4DCD3`)

- Establish a clear three-region frame: left sidebar toggle + separator + prominent current page title (18–20 px/600, Primary Text `#292522`; optional brief freshness/crumb text in Secondary/Muted where useful); right operational health indicator and account control separated into distinct visual groups.
- Health indicator: explicit semantic pill `Asistente activo` (Success `#1F8A5B` dot / success text on soft fill), or `Requiere atención` (Warning), `Sin conexión` (Danger), `No se pudo verificar` (neutral); never the ambiguous `Activo` alone.
- Account control: clearly defined white control with Hairline/Strong border, hover `#EFE9E2`, initials avatar, `Carlos Mendoza`, chevron; visible focus ring `#B13E22`.
- No global search, notification bell, dropdown language switcher, shortcut hints, or fake publish drawer.

### Three-surface rule and density

- **Rail/Navigation:** **Warm Sand `#E9DED3` is frozen as default.** Soft Charcoal `#292522` is reserved for a future opt-in High-Contrast / Ops Mode, never default.
- **Canvas:** one quiet warm-paper workspace `#F7F5F2`.
- **Elevated surfaces:** crisp white `#FFFFFF` with 1 px Hairline border `#E4DCD3`; subtle inset panel `#F2EDE7` for read-only/secondary rails; do not drift into a fourth arbitrary surface.
- Drop nested bordered card boxes inside `Resumen operativo`: use flat grouped rows, spacing and a single divider between groups. Do not add borders inside borders.
- Badge taxonomy capped at 3 visual variants: neutral, semantic status, subtle brand/live indicator. Only one high-contrast accent per attention row (left stripe **or** tinted badge/callout, not both flooding the row).
- One 12-column page grid for Inicio: action queue dominant; operational summary flat grouped; assistant health secondary and aligned with the summary height/row so no L-shaped void remains.
- Bandeja: Warm Sand rail, conversation list rail on subtle inset/warm neutral, white conversation surface, subtle inset context rail, 1 px borders; assistant bubbles use Brand Soft Fill `#FDECE7`/ink, customer bubbles white with Strong Border; active conversation row uses Brand Soft Fill + Brand Solid left indicator; attention rows use one accent (left stripe or compact badge/callout) and calm backgrounds.
- Bandeja filter chips must fit cleanly on one line in the ~328 px rail without clipping: compact horizontal padding/gap; all four labels (`Todas`, `Asistente`, `Atención`, `Conmigo`) fully visible; if overflow is unavoidable use a clean horizontal scroll with no half-cut chip.
- Severe allergy rows pair the Warning handoff/`Espera atención` indicator with a compact Danger allergy badge `Alergia grave` and a 3 px Danger `#C92A2A` left stripe; keep the row body calm and never flood the background with two accents.

## 6. Component and status families

### Actions and forms

- Buttons: primary (unified brand coral/terracotta solid `#C84B2C`, single main action; white text pass 4.67:1), secondary (important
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
   attention rows use **one** accent (left stripe or tinted status badge/callout), not both, and keep body background calmer.

### Status families (do not mix semantics)

- **OperationalStatusBadge** for stable business/runtime states: customer
  lifecycle (`Nuevo`, `Contactado`, `Convertido`, `Perdido`), availability
  (`Disponible`, `No disponible`), publication of knowledge (`Publicada`,
  `Borrador`, `Archivada`), translation completeness (`ES / EN`, `Solo ES`,
  `Falta traducción (EN)`).
- **AttentionBanner / warning callout** for operational attention:
  `Requiere atención`, `Solicitud recibida, no confirmada`, `Faltan datos`,
  `Alérgenos sin revisar`. Never render these as ordinary equal-weight pills.
- **Danger allergy signal:** a severe allergy mention in a customer message
  (e.g., Sophia Miller peanut allergy) shows a compact Danger soft badge
  `Alergia grave` with Danger text `#961C1C` and 3 px Danger left stripe; it
  may accompany the Warning handoff badge but must remain visually distinct from
  `Espera atención`.
- **Inline ownership indicator** for conversation state: **Info blue/slate dot** `#2B6CB0` + secondary text `Asistente` (ownership only; never coral or success green), Warning dot/badge `Espera atención`, Human indigo dot `La atiende una persona`. Header health `Asistente activo` remains Success green — AI ownership and live health are different concepts.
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
