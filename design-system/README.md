# Wasistant design system — ACME-UI derived

> **Design specification + exploration harness, not the production design
> system yet.** Canonical strategy, authoritative chain, token-parity gate, and
> real-component spike gate live in
> [`../docs/design/wasistant-acme-adoption-plan.md`](../docs/design/wasistant-acme-adoption-plan.md).
> The canonical production theme lives at `packages/ui/src/theme.css`
> (`@ab/ui`); `tokens.css` here is a deprecated exploration pointer with no
> theme values.

This is the Stitch-facing design specification for Wasistant. It is derived from
[`jtanori/acme-ui`](https://github.com/jtanori/acme-ui), not from the legacy
root `src/` app.

## Files

- `tokens.css` — deprecated pointer to `packages/ui/src/theme.css`.
- `components.md` — component recipes and ACME-UI block adaptation rules for
  Stitch and later implementation; not installed-component proof.
- `../DESIGN.md` — Stitch exploration brief.
- `../docs/design/wasistant-acme-adoption-plan.md` — the canonical ACME
  adoption strategy, inventory, limitations, integration contract, gates, and
  CI plan.
- `../STITCH-PROMPTS.md` — sequential, copy-paste prompts for exploration.
- `preview/` — exploratory static HTML fixtures, Playwright captures, and the
  separately gated Stitch runner; see [`preview/README.md`](./preview/README.md).

This folder is a design specification, not a published React package. No ACME
component source has been copied into the application.

## Working direction

The prompts use the attached product direction as a working assumption:

- **Style:** Warm Hospitality Operations (evolved from Warm Operational SaaS)
  — warm ivory/sage whitespace, precise operational density, and clear status
  colors.
- **Brand:** deep teal `#0F766E`, warm canvas `#F7F8F4`, white cards, restrained
  brand-only terracotta `#9C4737` (`#B85C4A` decorative-only), Plus Jakarta
  Sans with Inter as fallback.
- **Product content:** restaurant-first V1 with Casa Pelícano as the mock
  tenant. Tour-company examples in the early Stitch draft are not reused.
- **Product scope:** light only; no dark mode, purple gradients, monospace UI,
  generic blue SaaS, or fake functionality.
- **Routes:** `/app/*` names in the planning document are proposed logical
  routes, not implemented application routes.

If the brand or vertical changes, change the theme and mock-data instructions
before generating more screens.

## Token architecture

ACME-UI's three-layer model is preserved:

1. **Primitives:** raw brand values are allowed only in the canonical consumer
   theme at `../packages/ui/src/theme.css`.
2. **Semantic tokens:** `background`, `foreground`, `card`, `primary`,
   `muted`, `accent`, `warning`, `info`, `success`, `border`, `sidebar-*`, and
   the Wasistant-specific soft-surface pairs.
3. **Components:** consume semantic tokens and ACME's stable component APIs;
   never introduce raw hex colors or a component-specific color prop.

### Core visual tokens

| Role | Value | Usage |
| --- | --- | --- |
| Canvas | `#F7F8F4` | Application background |
| Surface | `#FFFFFF` | Cards, sidebar, popovers, sheets |
| Ink | `#22252B` | Primary text |
| Muted text | `#62666F` | Secondary text; selected to remain AA-readable on the light surfaces |
| Border | `#ECEAE4` | Card and structural borders |
| Primary / AI | `#0F766E` | Primary actions, selected states, AI marker |
| Primary hover | `#115E59` | Button hover |
| AI soft surface | `#E6F4F1` with `#0F766E` foreground | AI bubbles and AI metadata |
| Attention | `#D97706` / `#FEF3C7` | Human-attention and warning states |
| Attention ink | `#3F2D0B` on `#FEF3C7` | Readable warning text |
| Human / indigo | `#4F46E5` / `#EEF2FF` | Human-owned state and human context |
| Success | `#15803D` with white foreground | Confirmed, published, healthy states |
| Destructive | `#B42318` with white foreground | Errors and destructive actions |
| Brand terracotta | `#9C4737` / white (`#833A2D` hover) | Brand-only highlights/actions; never status semantics |
| Brand terracotta soft | `#F8EBE6` / `#8A3D2E` | Soft brand-only surfaces |
| Decorative terracotta | `#B85C4A` | Decorative only; never normal text |

The strong green `#15803D` is used instead of a light green with an unsafe
white foreground. Re-run the ACME contrast check if any token is changed.

### Shape, type, and layout

| Token / rule | Value |
| --- | --- |
| Font | Plus Jakarta Sans, Inter, system-ui fallback |
| Body | 14 px, regular/medium weights |
| Checkbox radius | 4 px (`rounded-xs`, including `--radius-xs`) |
| Control radius | 8 px (`rounded-lg`) |
| Card radius | 12 px (`rounded-xl`, Wasistant brand override) |
| Badge radius | 8 px (`rounded-md`, not pill-shaped) |
| Desktop sidebar | 248 px expanded; 76 px optional icon rail |
| Top bar | 64 px, sticky, subtle bottom border |
| Desktop frame | 1440 px wide |
| Mobile frame | 375 px wide |
| Page padding | 24 px desktop; 16 px mobile |
| Content maximum | 1280 px for standard pages; full-width operational grids may use the available shell width |

## Component inventory

The component recipes are in [`components.md`](./components.md). The main ACME
UI pieces used by this product are:

- **Actions:** Button, Badge, Avatar, Tooltip, Spinner, Toggle, ToggleGroup.
- **Surfaces:** Card, Popover, Dialog, AlertDialog, DropdownMenu, Sheet, Tabs,
  Table, Separator, ScrollArea.
- **Forms:** Input, Textarea, Label, FormField, InputGroup (optional composite
  fields), form (optional React Hook Form binding), Select, Checkbox, Switch,
  Slider.
- **Navigation:** Page primitives, Breadcrumb, Sidebar.
- **States:** Empty, ErrorState, DataState, Skeleton, Progress.
- **Feedback:** Alert for inline status/errors, Sonner for transient
  success/error feedback.

ACME-UI also supplies `shell`, `dashboard`, `master-detail`, `three-column`,
`settings`, `auth`, `crud`, `empty-first`, and the newer `navbar`, `header`, and
`footer` blocks. They are archetypes, not finished Wasistant pages. The
adaptation rules are recorded in
[`components.md`](./components.md) and in
`../docs/design/wasistant-page-inventory-and-acme-specs.md`.

## ACME-UI inventory sync — `51db31a`

This records the upstream inventory check; it is not a claim that
`tokens.css` is a synced or parity-verified theme.

Re-fetched `jtanori/acme-ui` `origin/main` at `51db31a`; this supersedes
`e9ef033`, `ed57e14`, and earlier `8ec509d` notes. The update adds `toggle`,
`toggle-group`, `slider`, `progress`, `alert`, and `scroll-area` primitives
(registry now 57 items) and updates the `auth` (`formError?` alert), `crud`
(`ToggleGroup` status filter and URL-state batching), `dashboard` (optional KPI
goal with `Progress`, activity feed in `ScrollArea`), `settings`
(`ToggleGroup` appearance picker, density `Slider`, billing storage `Progress`),
and `sidebar` (separate mobile drawer state, closed/`inert` start, Escape/backdrop
close, ref-counted scroll lock) blocks/primitives. The `navbar`, `header`, and
`footer` blocks remain public/authenticated chrome references with consumer
adaptations, not finished Wasistant pages.

The ten logical route groups and page/view boundaries are unchanged, but
current `settings.sections?`, auth slots, and new primitives require the
consumer adapters described in `components.md`. `settings` still has fixed
dirty/save values (now including `density`), and `AuthBlock` still lacks a
change-password flow; neither is a finished Wasistant screen. The ACME docs
build at this revision passed with 57 registry items and 88 static pages, and
type/registry/contrast checks plus style audits passed; no Wasistant CI render
was run.

The earlier token rules remain in force: `--radius-xs: 0.25rem` (4 px),
`rounded-xs` for Checkbox, `Kbd` at `text-xs`, and the strict
arbitrary-class/token-leakage guardrail. Wasistant keeps `Kbd` and global ⌘K
out of V1 because the product excludes monospace and global search. Pixel
values in the Stitch documents are design targets; implementation must use
semantic theme tokens and canonical utilities, not arbitrary classes. The warm
`#F7F8F4` canvas, brand-only terracotta, and compact radius scale (8 px
controls, 12 px cards, 8 px badges, 4 px checkbox) follow the Warm Hospitality
Operations direction; the 12 px card radius remains an explicit `--radius-xl`
brand override rather than `rounded-[12px]`.

## Non-negotiable implementation rules

- Use ACME's semantic tokens and component contracts; do not edit upstream
  component files to implement a one-off brand choice.
- Keep consumer customization in the theme, consumer adapters, or `className`
  overrides, following ACME-UI's R34 rule.
- Preserve ACME's state order: **pending → error → empty → success**.
- Every data view needs loading geometry, an error with retry, a contextual
  empty state, and a success state where applicable.
- Use ACME's focus, keyboard, ARIA, and reduced-motion behavior. A disabled
  control must explain why it is disabled.
- Do not add global search, a notification bell, Help, menu import, an
  availability calendar, or other dead controls to make a screen look complete.
- Reservations awaiting staff confirmation belong to **Reservas**, not an
  urgent Bandeja handoff. Bandeja increments only for a separate human-reply
  need.
- Publishing a configuration and activating the assistant are separate
  milestones. Never simulate a WhatsApp connection or a confirmed reservation.

## Stitch handoff

1. Paste `../DESIGN.md` into Stitch as the master style/shell prompt.
2. Open `../STITCH-PROMPTS.md` and copy each numbered prompt into the **same
   Stitch project**, one at a time and in order.
3. Keep the mock tenant and data consistent across screens.
4. Export desktop and mobile frames using the names specified in the prompts.
5. Treat any unsupported control or metric as a spec question, not as a reason
   to invent a new feature.
