# Wasistant component recipes

These recipes translate ACME-UI's component contracts into instructions for
Stitch. Component names refer to the ACME-UI registry; the visual values come
from `tokens.css` and `../DESIGN.md`.

## 1. Buttons and actions

**ACME-UI:** `Button`, `buttonVariants`, `Spinner`.

| Variant | Stitch treatment |
| --- | --- |
| Default / primary | Teal `#0F766E`, white text, 10 px radius, subtle shadow; hover `#115E59` |
| Secondary | White surface, `#ECEAE4` border, ink text, 10 px radius |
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
- 16 px radius through the theme's `rounded-xl` token, 1 px `#ECEAE4` border,
  and subtle `shadow-sm`. This is Wasistant's explicit brand override; do not
  use an arbitrary `rounded-[16px]` class.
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
`Checkbox`, `Switch`.

- Labels sit above controls; required fields are identified accessibly.
- Inputs have a 10 px radius, visible `#ECEAE4` border, and a teal focus ring.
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
- Response length uses a labeled short/medium/detailed range control; ACME-UI's
  reviewed registry does not include a slider, so this is a consumer-specific
  control, not an invented ACME component.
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

**ACME-UI:** `Sheet`, `Dialog`, `AlertDialog`, `Popover`, `DropdownMenu`.

- Simulator: right sheet around 480 px on desktop; full-screen mobile sheet.
- Conversation context and lead details: mobile bottom sheet.
- Publish review: saved-change drawer with one explicit publish action.
- Destructive operations use `AlertDialog`, not an accidental immediate action.
- Sheets trap focus, close with Escape, provide a close button, and return focus
  to the trigger.
- Scrims and z-index values come from the theme; never use ad-hoc z-indexes.

## 8. Tabs, lists, and tables

**ACME-UI:** `Tabs`, `Table`, `MasterDetailBlock` reference.

- Tabs and list/board views are URL-stateful in the real app so reload and
  Back/Forward work.
- Desktop lists can be dense; mobile converts tables to cards or a master-detail
  flow instead of forcing horizontal scrolling.
- Master-detail selection is controlled by the consumer. Selection must be
  deep-linkable in the implementation.
- Knowledge uses local tabs for Preguntas, Información y políticas, and Por
  enseñar. These are not separate sidebar destinations.

## 9. ACME-UI block adaptation map

| Block | Use it for | Do not use it as |
| --- | --- | --- |
| `shell` | Scroll structure and sidebar/header primitives | A finished Wasistant shell; its demo nav/search must be replaced |
| `dashboard` | KPI/card/data-state patterns | The restaurant Inicio; replace chart/activity and trend badges |
| `master-detail` | Reservas and Conocimiento list/detail | A finished mobile workflow without consumer URL/sheet adaptation |
| `three-column` | Bandeja layout reference | A finished chat inbox; custom thread, composer, and context are required |
| `settings` | Anchor nav, replacement `sections`, forms, SaveBar, danger-zone patterns | The complete Ajustes page; fixed dirty/save values and demo content require a Wasistant adapter |
| `auth` | Candidate source for Login and Change password; onboarding progress reference | A finished split-screen Login, three-password-field flow, or complete onboarding; custom behavior is required |
| `crud` | General filter/table/state patterns | A ready-made Menú or Reservas page; it is users-specific |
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

## 11. ACME-UI sync — `e9ef033`

Re-fetched `jtanori/acme-ui` `origin/main` at `e9ef033`; this supersedes the
`ed57e14` and earlier `8ec509d` synchronization notes. The route inventory is
unchanged, but auth/settings APIs, available primitives, and chrome blocks have
advanced:

- `settings.sections?` replaces the default section content model. Its dirty
  tracking and `onSave` still watch only fixed `SettingsValues`; Wasistant's
  seven Ajustes sections require a consumer-owned state/save adapter.
- `AuthBlock` supports login/register, field errors, pending state, brand,
  providers, remember-me/forgot-password, and legal slots. It is still a
  centered card and has no change-password mode or three-password-field model.
  Use `blocks/auth` as the candidate source for both auth flows, with custom
  Wasistant composition and behavior.
- `input-group` now provides composite fields and accessible password
  adornments. `AuthBlock` does not use it automatically; compose it only if a
  visibility toggle is wanted. `form` is an optional React Hook Form binding;
  `form-field` remains the presentational label/error wrapper.
- `accordion`, `collapsible`, `command`, `navigation-menu`, `pagination`, and
  `radio-group` are now available. Do not introduce global search, `Kbd`, or
  extra navigation merely because these primitives exist.
- `navbar`, `header`, and `footer` are new registry blocks at `e9ef033`. They
  have no direct Next/router import in their block entry files, but `header`
  still includes search/`Kbd`, notifications, and demo account actions, while
  `navbar`/`footer` target public marketing pages. Use their primitives or
  adapt them only with real consumer content; do not copy them into Wasistant's
  operational shell.
- The earlier token updates remain in force: `--radius-xs: 0.25rem` (4 px)
  and `rounded-xs` for Checkbox; `Kbd` uses `text-xs`; and the strict
  token-leakage/arbitrary-class guardrail requires semantic tokens and
  canonical utilities.
- Wasistant intentionally retains its 16 px card radius as a semantic
  `--radius-xl` brand override. If upstream parity is later preferred over the
  attached product direction, change the theme and every reference together to
  ACME's default 14 px scale.
