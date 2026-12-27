# Wasistant — Stitch master design specification

> **Exploration/reference artifact.** This is a Stitch-facing design
> specification, not the production design system or an acceptance proof. The
> canonical ACME-UI adoption strategy, authoritative chain, token-parity gate,
> and real-component spike gate live in
> [`docs/design/wasistant-acme-adoption-plan.md`](docs/design/wasistant-acme-adoption-plan.md).
>
> **Prompt 0 / master brief.** Paste this entire file into Stitch to create a new
> project. It defines the design system and shared shell only. Do not generate
> all pages in this prompt; the numbered prompts in `STITCH-PROMPTS.md` add one
> page or view at a time in the same project.

## 1. Product and task

Create a desktop web app called **Wasistant** for small tourism and hospitality
businesses. It is a WhatsApp Business AI assistant dashboard. The assistant
answers only approved FAQs in Spanish and English, captures structured requests,
and escalates to a person when needed.

The current product direction is **restaurant-first**. Use **Casa Pelícano**, a
neighborhood restaurant, as the mock tenant.
The operator is **Carlos Mendoza**, an owner/admin. All UI copy is Latin American
Spanish with informal “tú,” except English customer messages and English fields
in bilingual knowledge scenarios.

Create the master visual system and the shared application shell. Use a neutral
content placeholder in the shell; do not merge the individual pages into one
screen. The next prompt will replace the placeholder with Inicio.

## 2. Visual direction

Use **Warm Hospitality Operations** (evolved from Warm Operational SaaS):

- Warm ivory/sage whitespace with hospitality-oriented softness.
- Linear-like precision and operational density.
- Monday-like clarity for queues and statuses.
- Terracotta is brand-only—never warning, error, AI, or operational status.
- Not generic blue SaaS.
- No purple gradients, no dark mode, no monospace fonts, no technical jargon.
- AI is always identified with a teal sparkle `✦`.

### Design tokens

| Token | Value | Application |
| --- | --- | --- |
| Background | `#F7F8F4` | Warm ivory/sage canvas |
| Cards / surfaces | `#FFFFFF` | Cards, sidebar, popovers, sheets |
| Primary / AI | `#0F766E` | Primary buttons, selected states, AI marker |
| Primary hover | `#115E59` | Primary button hover |
| AI soft background | `#E6F4F1` | AI bubbles and AI metadata |
| Text | `#1E2126` | Primary text (`#22252B`→ darkened for ACME 15:1 canvas contrast) |
| Muted text | `#62666F` | Secondary text |
| Border | `#ECEAE4` | Cards and structural borders |
| Attention | `#D97706` / `#FEF3C7` | Human-attention and warning states |
| Attention text | `#3F2D0B` | Readable text on amber soft surfaces |
| Human | `#4F46E5` / `#EEF2FF` | Human-owned state and human context |
| Success | `#15803D` | Confirmed, published, healthy states |
| Destructive | `#B42318` | Errors and destructive actions |
| Brand accent (brand-only) | `#9C4737` / `#FFFFFF` | Auth/brand highlights or secondary brand actions; never status semantics |
| Brand accent soft | `#F8EBE6` / `#8A3D2E` | Soft brand-only surfaces |
| Decorative terracotta | `#B85C4A` | Decorative only; never normal text |

Use **Plus Jakarta Sans**, with Inter and system sans-serif as fallbacks. Body
text is 14 px. Use the compact radius scale **xs 4 px / sm 6 px / md 8 px /
lg 8 px / xl 12 px**: Checkbox uses `rounded-xs`, buttons and inputs use
`rounded-lg` (8 px), badges use `rounded-md` (8 px, not pill), and cards use
`rounded-xl` (12 px). The 12 px card value is Wasistant's explicit semantic
`--radius-xl` brand override, not an arbitrary `rounded-[12px]` class. Cards
have a 1 px border and a very subtle shadow. Primary buttons are teal with
white text. Secondary buttons are white with a border.

These are semantic design tokens, not permission to hardcode colors or arbitrary
classes throughout the screens. Pixel dimensions in this brief are design
targets; implementation must use semantic theme tokens and canonical Tailwind
utilities. Reuse the same token roles everywhere.

## 3. ACME-UI component language

Use the component behaviors and visual recipes from ACME-UI. The important
recipes are:

- **Button:** primary/secondary/outline/ghost/link/destructive variants; small,
  default, large, and icon sizes; loading spinner and disabled state.
- **Card:** white surface, 12 px radius through the theme's `rounded-xl`
  override, border, header/body/action/footer slots.
- **Badge:** default, secondary, outline, success, warning, info, destructive;
  badges are non-interactive status labels.
- **FormField:** label, control, hint, and error with accessible association;
  invalid fields use `aria-invalid` and a visible error message.
- **InputGroup / form:** optional composite-field and React Hook Form binding;
  use them when needed, while `FormField` remains the accessible label/error
  wrapper.
- **Input / Textarea / Select / Checkbox / Switch:** consistent controls, teal
  focus ring, keyboard support, and readable validation. Checkbox uses ACME-UI's
  current `rounded-xs` (`--radius-xs: 0.25rem`, 4 px), not arbitrary
  `rounded-[4px]`.
- **Tabs / ToggleGroup:** use `Tabs` when content panels change; use
  `ToggleGroup type="single"` for segmented filters or single choices with no
  tabpanel, and `type="multiple"` only for real multi-select choices.
- **Alert / Progress / Slider / ScrollArea:** alerts carry inline form-level or
  page status with severity-appropriate roles (not field errors or ephemeral
  toasts); progress needs an accessible name and real numeric context; sliders
  show their current value in text and label every thumb; scroll areas need an
  explicit height and keyboard-reachable viewport.
- **Sheet / Dialog / AlertDialog / Popover:** use the ACME surface and z-index
  model; focus is trapped in modal surfaces and Escape closes them.
- **DataState / Skeleton / Empty / ErrorState:** resolve data in the order
  **pending → error → empty → success**. Errors include retry; skeletons match
  the real content geometry.
- **Sidebar / Page primitives:** explicit scroll regions, stable active states,
  accessible labels, and responsive off-canvas behavior, including the mobile
  drawer's closed/`inert` start, Escape/backdrop close, and background scroll
  lock.
- **Kbd:** omitted from Wasistant V1. ACME-UI's current `Kbd` contract uses
  `text-xs` and `font-mono`; do not reintroduce shortcut hints without
  reconciling that with the product's no-monospace and no-global-⌘K rules.

ACME-UI was re-checked at `8448a17` (superseding `0bb0a17`, `51db31a`,
`e9ef033`, `ed57e14`, and the earlier `8ec509d` note); the stable Railway
registry at `https://acme-ui-docs-production.up.railway.app/r/` matches its 58
local registry items. `shell`/`crud` are router-neutral, `SidebarProvider`
supports controlled state, registry dependencies are namespaced,
`header`/`navbar`/`footer` are configurable/honest, and `SettingsLayout`
provides a controlled layout/save bar for custom settings. Upstream also
publishes a consumer theme contract/checker; our theme covers all 116 required
tokens, ink darkened to `#1E2126` gives `--background`/`--foreground` 15.14:1,
and official `check-theme --light-only` passes. `SettingsBlock` default values,
`dashboard`, and `AuthBlock`
change-password remain limited, so those blocks are not finished Wasistant
pages. The full route/view review, third-party integration contract, and gated
CI plan are in `docs/design/wasistant-acme-adoption-plan.md`.

Do not copy ACME-UI's demo content. Use its component language, not its Acme,
Panel, Usuarios, Documentos, project, or generic chart examples.

## 4. Global application shell

### Desktop

Use a **248 px white left sidebar** and a **64 px sticky top bar**. The main
content has a maximum width of 1280 px for standard pages, 24 px padding, and a
12-column grid where a grid is useful. Allow an explicit collapsed sidebar of
76 px with tooltips; do not force icon-only navigation on small-business users.

Sidebar content:

- Logo/wordmark: `✦ Wasistant`.
- Real tenant name below the logo: `Casa Pelícano` in the mock, with `Restaurante`
  as a small caption. Do not add a business-switcher chevron until switching
  exists.
- Primary navigation:
  - `Inicio`
  - `Bandeja` with an amber badge only when conversations need a human reply
  - `Reservas` with a badge only for complete requests awaiting staff decision
  - `Menú`
  - `Conocimiento`
  - `Asistente`
- Secondary navigation:
  - `Ajustes`
  - `Ayuda` only if a real destination exists; otherwise omit it
  - Account menu with profile, password, dashboard language, and logout
- A prominent outline `Probar asistente` action.

Top bar:

- Current page title or breadcrumb/back button.
- Assistant status pill with states such as `Activo`, `En pausa`,
  `Requiere atención`, and `Desconectado`; clicking opens a small status popover.
- `✦ Probar asistente` secondary button.
- `3 cambios sin publicar · Revisar` only when saved drafts are waiting for
  publication; this opens a review drawer.
- Account/avatar for Carlos.

Do **not** include a global ⌘K search, notification bell, top-bar language
switcher, or keyboard-shortcut hints in V1. Keep search inside Bandeja, Reservas,
Menú, and Conocimiento. Implementation should follow ACME-UI's current strict
token-leakage guardrail: semantic tokens and canonical utilities, not hardcoded
hex utilities or arbitrary radius/type/dimension classes.

### Medium and mobile

At approximately 768–1279 px, use an off-canvas navigation drawer instead of
squeezing the sidebar. On mobile at 375 px:

- Use a compact top app bar with title/back and global status.
- Provide a full navigation drawer.
- Use bottom tabs: `Inicio · Bandeja · Reservas · Menú · Más`.
- `Más` contains Conocimiento, Asistente, Ajustes, Probar asistente, Help only
  when real, and the account menu.
- Conversation details use a contextual back button; lead/context details open
  as a bottom sheet.

### Badge and queue rules

- **Bandeja:** conversations requiring a human reply.
- **Reservas:** complete reservation requests awaiting a staff decision.
- **Menú:** no urgent badge initially; an optional review indicator comes later.
- **Conocimiento:** no urgent badge merely because unanswered questions exist.
- **Inicio:** no badge.
- A reservation request received by the assistant does **not** automatically
  pause the assistant, create an urgent Bandeja badge, or confirm a table.

## 5. Shared mock data

Use this exact mock dataset consistently across all subsequent prompts:

- **Business:** Casa Pelícano, restaurant; timezone `America/Hermosillo`;
  currencies MXN/USD as appropriate; languages ES and EN, default ES.
- **Operator:** Carlos Mendoza, owner/admin.
- **Ana López:** Spanish speaker; complete reservation request for Friday 20 at
  20:30, 4 people; status `Por confirmar`; request received but not confirmed.
- **Sophia Miller:** English speaker; allergy question; waiting 12 minutes;
  needs a human; appears in Bandeja's urgent queue.
- **Mark Davis:** English speaker; asks `Do you have parking?`; appears in the
  unanswered-knowledge queue.
- **Roberto Martínez:** Spanish speaker; asks about opening hours; assistant
  handled the conversation.
- **Lucía Ramírez:** reservation in `En seguimiento`.
- **Tom Becker:** reservation in `Confirmada`.
- **Elena Gómez:** reservation in `No concretada` and a human-owned conversation
  about a requested change.
- **Menu examples:** Entradas, Platos fuertes, Postres, Bebidas, Infantil;
  include dietary tags and allergen-review states without claiming that an
  unknown allergen list means a dish is safe.
- **Knowledge examples:** location, hours, reservations, parking, pets, children,
  payment methods, takeout/delivery, dress code, vegetarian/vegan options, and
  groups/events. ES and EN versions are paired where shown.

For static design mocks, illustrative Home metrics may be shown only with clear
definitions: reservation requests received, confirmed by the team, requests
outside service hours, and conversations handled by the assistant. Do not use
undefined `86% resueltas`, hours-saved, revenue-recovered, or response-time
metrics.

## 6. Shared page and state rules

Every subsequent page must inherit this shell and design system:

- Warm canvas, white cards, teal primary actions, indigo human state, amber
  attention state, and teal AI marker.
- Desktop frames are 1440 px wide; mobile frames are 375 px wide.
- Use real empty/loading/error/success compositions where data is involved.
- Do not show dead links or fake controls. Omit Help, global search, menu import,
  availability calendar, follow-up, payments, and platform administration until
  they are real.
- Reservation confirmation happens in the reservation detail, not directly from
  Inicio.
- Onboarding creates and tests a draft. It does not make the assistant live just
  because the owner clicked Continue.
- Setup complete, configuration published, and assistant live are three separate
  milestones.
- WhatsApp connection is shown as a real manual/concierge state; never simulate
  `Connected`.
- Allergy and food-safety questions always escalate to a person. Never guarantee
  that a dish is allergen-free.
- Reservation requests say “solicitud recibida, no confirmada” until staff
  confirm them.
- Preserve keyboard focus, visible focus states, semantic headings, accessible
  labels, and reduced-motion behavior.

## 7. Required master output

Generate:

1. The semantic color/type/radius/elevation system described above.
2. The desktop application shell at 1440 px with the 248 px sidebar and 64 px
   top bar.
3. The mobile shell at 375 px with the app bar, drawer trigger, and bottom tabs.
4. A neutral content placeholder in the main area, not a merged dashboard of all
   pages.
5. Reusable component annotations for Button, Card, Badge, FormField, Tabs,
   Sheet, DataState, Sidebar, and PageHeader.

After the master shell is accepted, use `STITCH-PROMPTS.md` one prompt at a time
in the same project. Keep the sidebar, colors, typography, mock tenant, and mock
data consistent from screen to screen.
