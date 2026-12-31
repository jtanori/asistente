# Wasistant component recipes

> **Exploration/reference artifact.** These recipes are design guidance, not
> proof that ACME components are installed or that tokens resolve. Canonical
> strategy, token-parity gate, and real-component spike gate live in
> [`../docs/design/wasistant-acme-adoption-plan.md`](../docs/design/wasistant-acme-adoption-plan.md).

These recipes translate ACME-UI's component contracts into instructions for
Stitch. Component names refer to the ACME-UI registry; the visual values come
from `../DESIGN.md` and the canonical `../packages/ui/src/theme.css` (`tokens.css`
here is a deprecated pointer).

## 1. Buttons and actions

**ACME-UI:** `Button`, `buttonVariants`, `Spinner`.

| Variant | Stitch treatment |
| --- | --- |
| Default / primary | Teal `#0F766E`, white text, 8 px radius, subtle shadow; hover `#115E59` |
| Secondary | White surface, `#ECEAE4` border, ink text, 8 px radius |
| Outline | Transparent/white background, visible border, teal or ink text |
| Ghost | Transparent until hover, then soft teal `#E6F4F1` |
| Link | Teal text, no heavy container |
| Destructive | `#B42318`, white text; confirmation required for destructive operations |

Sizes: small 32 px high, default 36 px, large 40 px, icon 36 px. Icons are 16 px
and never stretch. Loading buttons show a spinner, become disabled, and expose
`aria-busy="true"`. Icon-only buttons need an accessible label. Disabled
buttons explain why through an adjacent hint or tooltip.

## 2. Cards and surfaces

**ACME-UI:** `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`,
`CardAction`, `CardFooter`.

- White `#FFFFFF` surface.
- 12 px radius through the theme's `rounded-xl` token, 1 px `#ECEAE4` border,
  and subtle `shadow-sm`. This is Wasistant's explicit brand override; do not
  use an arbitrary `rounded-[12px]` class.
- 24 px desktop padding; 16 px mobile padding.
- A card action belongs in the header's action slot, not floating arbitrarily.
- Interactive cards use a restrained hover border/shadow and a visible focus
  ring. Do not make every card look clickable.
- Popovers and sheets use the same surface tokens but a stronger shadow and the
  ACME z-index tiers.

## 3. Badges and status language

**ACME-UI:** `Badge` variants `default`, `secondary`, `outline`, `destructive`,
`success`, `warning`, `info`.

Use badges for status, never as a substitute for a button:

| Meaning | Treatment |
| --- | --- |
| AI / assistant | Soft teal `#E6F4F1`, teal text, teal sparkle `✦` |
| Needs a person | Amber soft surface `#FEF3C7`, dark amber text |
| Human-owned | Indigo soft surface `#EEF2FF`, indigo text |
| Published / confirmed / healthy | Strong green with readable foreground |
| Draft | Neutral/outline badge; do not confuse with published |
| Error | Destructive badge plus a readable error message |

Badges are not interactive. Use a Button or link for actions.

## 4. Forms and validation

**ACME-UI:** `Input`, `Textarea`, `Label`, `FormField`, `InputGroup` (optional
composite fields), `form` (optional React Hook Form binding), `Select`,
`Checkbox`, `Switch`, `Slider`, `Toggle`, `ToggleGroup`, `Alert`, `Progress`.

- Labels sit above controls; required fields are identified accessibly.
- Inputs have an 8 px radius, visible `#ECEAE4` border, and a teal focus ring.
- Checkbox uses ACME-UI's current `rounded-xs` utility and the theme's
  `--radius-xs: 0.25rem` (4 px); do not restore the old arbitrary
  `rounded-[4px]` class.
- `FormField` owns the label/control/error relationship. Errors take precedence
  over hints and are associated with the control through `aria-describedby`.
- `InputGroup` can compose leading/trailing adornments and a password visibility
  button with `aria-pressed`; its button target is at least 44 px. The expanded
  ACME `AuthBlock` (`61cfcde`/`5cbec58`) applies it to password fields, and
  Wasistant's auth wrappers reuse the same composition.
- `form` is an optional React Hook Form binding; the consumer supplies any zod
  resolver. Keep using `FormField` for the presentational label/error recipe.
- Invalid controls use `aria-invalid="true"` and a destructive border/message.
- Selects, checkboxes, switches, and tabs retain keyboard and ARIA behavior.
- Response length uses a labeled short/medium/detailed `Slider` with the current
  value shown in text; give the thumb an accessible name and keep `step`
  consistent with the displayed precision.
- `ToggleGroup type="single"` fits segmented filters and single choices without
  a tabpanel; use `Tabs` when panels actually change. Do not use a toggle for a
  passive status label.
- `Alert` handles inline form-level or page status with semantic severity roles;
  field errors stay in `FormField`, and brief confirmations use Sonner.
- `Progress` needs an accessible name and visible numeric context where
  applicable; show indeterminate progress only when work is active but no
  percentage exists. Never invent a goal/percentage.
- Save buttons show pending state. Server validation remains authoritative.

## 5. Navigation and shell

**ACME-UI:** `SidebarProvider`, `Sidebar`, `SidebarInset`, `Sidebar*`,
`Breadcrumb`, `PageContainer`, `PageHeader`.

- Expanded desktop sidebar: 248 px; optional collapsed rail: 76 px with
  tooltips and screen-reader labels.
- Sidebar navigation is flat and labeled. Vertical labels come from the active
  pack: Reservas/Menú for restaurants, Solicitudes/Propiedades/Tours later.
- Top bar: 64 px, sticky, page title/back or breadcrumb on the left; assistant
  status, `Probar asistente`, and saved-drafts review on the right.
- Medium screens use an off-canvas drawer rather than squeezing the sidebar.
- Mobile uses a compact app bar, a full navigation drawer, and bottom tabs:
  Inicio · Bandeja · Reservas · Menú · Más.
- Explicit scroll regions prevent nested/double scrollbars.
- Do not include a global search, notification bell, language switcher, or
  keyboard-shortcut hints in the top bar for V1. ACME-UI's current `Kbd`
  contract uses `text-xs` and `font-mono`; do not reintroduce `Kbd` without
  reconciling that with Wasistant's no-monospace product rule.

## 6. Data states

**ACME-UI:** `DataState`, `Skeleton`, `Empty`, `ErrorState`.

Resolve states in this order: **pending → error → empty → success**.

| State | Required treatment |
| --- | --- |
| Pending | Skeletons matching the real card/list/thread geometry; `aria-busy` where useful |
| Error | Readable error, `role="alert"`, and a retry action |
| Empty | Context-specific message and next action; distinguish no data from no filter results |
| Success | Real content with no unnecessary skeleton or flashing |

Home has two different empty states: a new account sees setup progress and a
product explanation; a configured account with no activity sees “Todo está al
día” and useful next actions.

## 7. Overlays and drawers

**ACME-UI:** `Sheet`, `Dialog`, `AlertDialog`, `Popover`, `DropdownMenu`,
`ScrollArea`.

- Simulator: right sheet around 480 px on desktop; full-screen mobile sheet.
- Conversation context and lead details: mobile bottom sheet.
- Publish review: saved-change drawer with one explicit publish action.
- Destructive operations use `AlertDialog`, not an accidental immediate action.
- Sheets trap focus, close with Escape, provide a close button, and return focus
  to the trigger.
- Scrims and z-index values come from the theme; never use ad-hoc z-indexes.
- `ScrollArea` is for bounded internal regions such as activity feeds or
  message lists; declare an explicit height and keep its viewport
  keyboard-reachable. Do not use it as a substitute for the page's own scroll
  structure or the chat composer.

## 8. Tabs, lists, and tables

**ACME-UI:** `Tabs`, `ToggleGroup`, `Table`, `MasterDetailBlock` reference.

- Tabs and list/board views are URL-stateful in the real app so reload and
  Back/Forward work.
- Desktop lists can be dense; mobile converts tables to cards or a master-detail
  flow instead of forcing horizontal scrolling.
- Master-detail selection is controlled by the consumer. Selection must be
  deep-linkable in the implementation.
- Knowledge uses local tabs for Preguntas, Información y políticas, and Por
  enseñar. These are not separate sidebar destinations.
- Use `ToggleGroup type="single"` for a list/status filter (radio semantics) and
  `Tabs` only where a real tabpanel changes; `type="multiple"` is for genuine
  multi-select.

## 9. ACME-UI block adaptation map

| Block | Use it for | Do not use it as |
| --- | --- | --- |
| `shell` | Router-neutral scroll structure, sidebar/header primitives, controlled sidebar state, and corrected mobile drawer | A finished Wasistant shell; its demo nav and `SiteHeader` search/`Kbd`/56 px chrome still need a Wasistant wrapper |
| `dashboard` | KPI/card/data-state patterns, optional goal `Progress`, and activity `ScrollArea` | The restaurant Inicio; replace chart/activity and trend badges, and use only real metrics/goals |
| `master-detail` | Reservas and Conocimiento list/detail | A finished mobile workflow without consumer URL/sheet adaptation |
| `three-column` | Bandeja layout reference | A finished chat inbox; custom thread, composer, and context are required |
| `settings` / `settings-layout` | `SettingsLayout` anchor nav, consumer sections, sticky SaveBar, danger-zone, `ToggleGroup`/`Slider`/`Progress` patterns | The complete Ajustes page; `SettingsBlock` default values/demo storage require a Wasistant `TenantConfig` adapter |
| `auth` | Candidate source for Login and Change password, including `formError?`; onboarding progress reference | A finished split-screen Login, three-password-field flow, or complete onboarding; custom behavior is required |
| `crud` | General filter/table/state patterns, including `ToggleGroup` status filtering | A ready-made Menú or Reservas page; it is users-specific and its URL/seed demo lives in docs |
| `empty-first` | Empty/DataState primitives | Wasistant content; its project-specific example is irrelevant |

## 10. Content and accessibility rules

- Mark AI output with a teal `✦`; do not use a generic robot icon everywhere.
- Use Spanish UI copy with informal “tú,” except English customer messages and
  English knowledge fields where the scenario requires them.
- Reservation requests always say they are **received, not confirmed** until a
  person confirms them.
- An empty allergen list means unknown, not allergen-free. Allergy and
  food-safety questions go to a person.
- Do not show real availability, a confirmed booking, a connected WhatsApp
  channel, or an imported menu unless the corresponding real state exists.
- Preserve focus visibility, keyboard operation, accessible names, semantic
  headings, and reduced-motion behavior in every generated screen.

## 11. ACME-UI inventory sync — `83b29a9`

This is an upstream inventory check, not installed-component proof or a token
parity claim.

> **Current sync pin (2026-12-31):** `83b29a9` (`contractsVersion` 3.0.0,
> 61 registry items). The upstream theme contract is unchanged from
> `8448a17`; Wasistant keeps its current compact theme/typeface. See
> `docs/design/wasistant-acme-adoption-plan.md` for the full audit and the
> approved adoption split (#275/#276/#277). The auth expansion note below
> remains historical context for the installed auth source.

> **Later auth expansion (2026-12-27, issue #153):** ACME's deployed registry now
> includes commit `61cfcde` (deployed from `5cbec58`) with an expanded `auth`
> block: login/register/recovery/reset-password/verification/change-password
> modes and password visibility via `InputGroup`. Wasistant installs the auth
> item and its primitives in `apps/dashboard` and composes centered login and
> change-password wrappers around them.

Re-fetched `jtanori/acme-ui` `origin/main` at `8448a17`; this supersedes
`0bb0a17`, `51db31a`, `e9ef033`, `ed57e14`, and earlier `8ec509d` notes. The
stable Railway registry matches all 58 locally built registry items. Route
inventory is unchanged; the incremental changes are:

- `settings-layout` is a new primitive with consumer-controlled `sections`,
  `dirty`, `saving`, `onSave`, `onDiscard`, and danger sections; `SettingsBlock`
  composes it for its fixed demo model. Use `SettingsLayout` directly for
  custom Ajustes.
- Upstream publishes `theme-contract.json` + `check-theme.mjs` and an example
  brand; our canonical theme covers all 116 required tokens/mappings, ink
  `#1E2126` on `#F7F8F4` gives 15.14:1, and official checker passes.
- Registry dependencies are namespaced (`@acme/*`); `shell`/`crud` are
  router-neutral; `SidebarProvider` supports controlled `open`/`mobileOpen`;
  `header`/`navbar`/`footer` are configurable/honest; auth contract documents
  `InputGroup`/change-password composition.
- Still open/unchanged: `SettingsBlock` default values/demo storage,
  `dashboard` generic model, `master-detail`/`three-column`/`empty-first`,
  `badge` soft `rounded-full`, shell `SiteHeader` search/`Kbd`/56 px.
- Base token files are unchanged; our `@ab/ui` parity gate passes latest
  components. Wasistant keeps compact Warm Hospitality Operations radii
  (8 px controls, 12 px cards, 8 px badges, 4 px Checkbox).
