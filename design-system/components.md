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
  button with `aria-pressed`; its button target is at least 44 px. `AuthBlock`
  does not apply it automatically.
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
| `shell` | Scroll structure, sidebar/header primitives, and the sidebar's corrected mobile drawer state | A finished Wasistant shell; its demo nav/search and Next-navigation wiring must be replaced |
| `dashboard` | KPI/card/data-state patterns, optional goal `Progress`, and activity `ScrollArea` | The restaurant Inicio; replace chart/activity and trend badges, and use only real metrics/goals |
| `master-detail` | Reservas and Conocimiento list/detail | A finished mobile workflow without consumer URL/sheet adaptation |
| `three-column` | Bandeja layout reference | A finished chat inbox; custom thread, composer, and context are required |
| `settings` | Anchor nav, replacement `sections`, forms, SaveBar, danger-zone, `ToggleGroup`/`Slider`/`Progress` patterns | The complete Ajustes page; fixed dirty/save values and demo content (including hardcoded storage figures) require a Wasistant adapter |
| `auth` | Candidate source for Login and Change password, including `formError?`; onboarding progress reference | A finished split-screen Login, three-password-field flow, or complete onboarding; custom behavior is required |
| `crud` | General filter/table/state patterns, including `ToggleGroup` status filtering | A ready-made Menú or Reservas page; it is users-specific and its default entry still imports Next navigation |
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

## 11. ACME-UI inventory sync — `51db31a`

This is an upstream inventory check, not installed-component proof or a token
parity claim.

Re-fetched `jtanori/acme-ui` `origin/main` at `51db31a`; this supersedes
`e9ef033`, `ed57e14`, and earlier `8ec509d` synchronization notes. The route
inventory is unchanged, but auth/settings APIs, available primitives, and
chrome blocks have advanced:

- New primitives at `51db31a`: `toggle`, `toggle-group`, `slider`, `progress`,
  `alert`, and `scroll-area`. Use them for real controls/states as described in
  the recipes above; their existence does not add product features or fake
  data.
- `settings.sections?` replaces the default section content model, and the
  appearance/general controls now use `ToggleGroup`, density `Slider`, and a
  `Progress` storage demo. Its dirty tracking and `onSave` still watch only
  fixed `SettingsValues`; Wasistant's seven Ajustes sections require a
  consumer-owned state/save adapter, and demo density/storage values must not
  be copied unless real.
- `AuthBlock` supports login/register, field errors, `formError?` (destructive
  `Alert`, announced once), pending state, brand, providers,
  remember-me/forgot-password, and legal slots. It is still a centered card
  and has no change-password mode or three-password-field model. Use
  `blocks/auth` as the candidate source for both auth flows, with custom
  Wasistant composition and behavior.
- `input-group` provides composite fields and accessible password adornments.
  `AuthBlock` does not use it automatically; compose it only if a visibility
  toggle is wanted. `form` is an optional React Hook Form binding;
  `form-field` remains the presentational label/error wrapper. The auth
  contract's note that visibility is only a future follow-up is stale.
- `accordion`, `collapsible`, `command`, `navigation-menu`, `pagination`, and
  `radio-group` are available. Do not introduce global search, `Kbd`, or extra
  navigation merely because these primitives exist.
- `crud` now uses `ToggleGroup type="single"` for its status filter and batches
  URL updates; its default `UsersPage` entry still imports Next navigation and
  remains users-specific. `dashboard` adds optional KPI goals with `Progress`
  and a fixed-height activity `ScrollArea`, but remains a generic model, not
  restaurant Inicio. `sidebar` now has separate desktop/mobile open state,
  starts the mobile drawer closed with `inert`, closes on Escape/backdrop/
  desktop resize, and uses a ref-counted scroll lock.
- `navbar`, `header`, and `footer` remain registry blocks from `e9ef033` with
  no direct Next/router import in their block entries, but `header` still
  includes search/`Kbd`, notifications, and demo account actions, while
  `navbar`/`footer` target public marketing pages. Use their primitives or
  adapt them only with real consumer content; do not copy them into Wasistant's
  operational shell.
- The earlier token updates remain in force: `--radius-xs: 0.25rem` (4 px)
  and `rounded-xs` for Checkbox; `Kbd` uses `text-xs`; and the strict
  token-leakage/arbitrary-class guardrail requires semantic tokens and
  canonical utilities.
- Wasistant intentionally uses its compact Warm Hospitality Operations radius
  scale: 8 px controls (`--radius-lg`), 12 px cards (`--radius-xl`), 8 px badges
  (`--radius-md`), and 4 px Checkbox (`--radius-xs`). If upstream parity is later
  preferred over the attached product direction, change the theme and every
  reference together.
