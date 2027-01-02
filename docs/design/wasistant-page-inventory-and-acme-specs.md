# Wasistant — page inventory and ACME-UI integration specs

> **Planning deliverable — 2026-12-25.** This document reviews the six supplied
> product attachments against `apps/dashboard` and `jtanori/acme-ui`. It does not
> implement routes, components, API changes, or graphic files.
>
> The intended output is a small set of reusable page specifications. A page,
> a tab, an onboarding step, and an overlay are not the same thing: only the
> first group should become separate routes.
>
> For the canonical ACME adoption strategy, authoritative chain, limits,
> third-party integration contract, maintainer questions, token-parity gate,
> real-component spike gate, and gated CI plan, see
> [`wasistant-acme-adoption-plan.md`](./wasistant-acme-adoption-plan.md). This
> document is supporting page inventory only.

## 1. Recommendation

Build **one shared application shell and ten route groups**, then reuse the
same compositions for their tabs, steps, and overlays:

1. Login
2. Change password
3. Inicio
4. Bandeja
5. Reservas / Solicitudes
6. Menú / Propiedades / Tours (catalog)
7. Conocimiento
8. Asistente
9. Ajustes
10. Onboarding (focused, without the operational sidebar)

The legal pages already exist and should remain separate. Help, global search,
a notification center, Insights, Automations, an availability calendar, menu
import, follow-up, payments, and platform administration are **not** part of
this asset batch because the attachments either omit them or explicitly defer
them.

The strongest ACME-UI starters are:

- `master-detail` for Reservas/Solicitudes and Conocimiento.
- `OnboardingBlock` for the onboarding progress shell, not for the complete
  onboarding behavior.
- ACME's sidebar, card, form, sheet, badge, and data-state primitives for the
  rest of the product.

The ACME-UI `shell`, `dashboard`, `settings`, and `three-column` blocks are
useful references but are too demo-specific to copy as finished Wasistant
pages. See section 6.

## 2. How the attachments were interpreted

| Source | What it contributes | How it is used here |
| --- | --- | --- |
| `wasistant-a` | Initial Stitch prompts, visual direction, and the first screen list | Screen inventory and interaction ideas; its tour-company mock data is treated as legacy mock content, not the V1 restaurant content. |
| `onboarding-flow` | Seven onboarding steps, resume/save behavior, and the distinction between setup, publication, and activation | Authoritative onboarding behavior specification. |
| `main-home-upgrade` | Labeled sidebar, slim top bar, stable route names, and badge rules | Authoritative shell/navigation direction. |
| `main-home-upgrade-extend` | Restaurant Inicio as a shift-control page and vertical-specific labels/formats | Authoritative Home composition and future vertical variation. |
| `business-settings-upgrade` | Vertical packs, restaurant-first sequencing, and catalog/lead behavior | Product/data context for Menú, Reservas, and onboarding. |
| `business-settings-upgrade-config` | Restaurant pack fields, policies, seed knowledge, escalation rules, and sample tests | Data contract for the specs; it is not a finished UI or API implementation. |
| `apps/dashboard` | The routes and components that actually exist now | Baseline for deciding what to adapt versus what is genuinely new. |

### Important conflicts to resolve before producing final assets

The attachments are not completely consistent. The proposed defaults below are
explicit so they can be reviewed rather than hidden:

- **Brand:** The approved frozen system is **Warm Coral Hospitality**
  (`docs/design/stitch-warm-coral-final/DESIGN.md`, #312/#315/#316): Warm Sand
  rail `#E9DED3`, canvas `#F7F5F2`, unified coral ramp `#C84B2C`/`#B13E22`/
  `#96331B`, Plus Jakarta Sans, compact radii. Historical teal `#0F766E`,
  crimson `#C8103E`, and ACME blue/Inter defaults are not production authority.
- **Vertical/mock content:** the early Stitch prompts describe a tour operator;
  the later restaurant pack and restaurant-first plan say restaurants are V1.
  Use restaurant mock data for the next round of specs.
- **Routes:** the later attachments propose `/app`, `/app/inbox`, `/app/leads`,
  `/app/catalog`, `/app/knowledge`, `/app/assistant`, and `/app/settings`.
  Those routes do not exist yet. The current app uses `/`, `/asistente`,
  `/conversations`, `/conversations/[id]`, `/leads`, `/knowledge`, and
  `/settings`; the legacy conversation routes redirect to `/` or `/?c=<id>`.
  Treat the `/app/*` map as a proposed target with legacy redirects, not as a
  completed migration.
- **Reservation badges:** the restaurant pack contains `attentionQueue: true`,
  while the later Home/navigation documents say a reservation awaiting staff
  confirmation increments Reservas, not Bandeja. The recommended rule is the
  latter: Bandeja increments only for a separate human-reply need.
- **Home priority:** one attachment puts pending reservations first; another
  puts conversations needing a person first. Recommended rule: human-attention
  / safety items come first, then reservation review.
- **Metrics:** the early mocks contain `86% resueltas`, hours saved, and a 4 s
  response time without a defined data contract. Do not turn those numbers into
  permanent assets. Use only metrics with a real definition and timestamp/source.

## 3. Route and page inventory

“Target route” below is the proposed route from the later attachments. It is
included so the specs have stable names for integration; it is not a claim that
the routes are implemented.

| ID | Page / logical destination | Current implementation | Target route and local state | What is actually needed |
| --- | --- | --- | --- | --- |
| `AUTH-LOGIN` | Login | `/login` | `/login` | Centered ACME-UI auth composition shared with the actual route (issue #153); Prompt 19 is now centered and desktop-only. A forgot-password link requires a real destination; otherwise omit it. |
| `AUTH-PASSWORD` | Change password | `/cambiar-password` | `/cambiar-password` | Keep as a separate auth event. It is not an onboarding step and must not restart onboarding on a later password reset. |
| `HOME` | Inicio | No dedicated current Home; current `/` is Bandeja and the old summary lives under Asistente | `/app` | New shift-control page for the restaurant. Include conditional alerts, human attention, pending reservations, defined metrics, knowledge improvement, and setup/catalog secondary card. |
| `INBOX` | Bandeja | `/`; `/conversations` → `/`; selection such as `/?c=<id>` | `/app/inbox`; selection such as `?c=<id>` and filters such as `?owner=` | Adapt the existing three-panel inbox. Desktop needs list + thread + context; mobile needs list → thread → context sheet. Do not create a second inbox for reservations. |
| `LEADS` | Reservas / Solicitudes (future Clientes/Cotizaciones labels) | `/leads` → `/?tab=clientes`; current Clients tab and generic leads | `/app/leads`; local `view=list\|board`, status filters, and `?id=` for detail | Turn the existing generic lead list into the vertical work queue. Add reservation detail, complete/incomplete states, and optional board view. A separate Customers page is not required for restaurant V1. |
| `CATALOG` | Menú (future Propiedades/Tours) | No catalog route in the inspected dashboard | `/app/catalog`; local category/item editor state | New route and CRUD composition for categories and dishes, including price, availability, service period, dietary tags, allergen review, and seasonal review dates. Menu import is omitted until it really exists. |
| `KNOWLEDGE` | Conocimiento | `/knowledge` → `/asistente?tab=conocimiento` | `/app/knowledge`; tabs `preguntas`, `informacion`, `por-ensenar` | Adapt the existing FAQ CRUD and knowledge-gap UI into three local views. Add the bilingual editor and structured information/policies editing. Opening hours belong here; timezone belongs in Ajustes. |
| `ASSISTANT` | Asistente | `/asistente`; current tabs `resumen`, `conocimiento`, `configuracion`, `probar` | `/app/assistant`; local tabs `personalidad`, `reservas`, `atencion-humana`, `si-no-sabe` | Create a focused configuration composition with a live phone preview. Reuse the existing settings model where possible, but do not duplicate the same fields in Ajustes. |
| `SETTINGS` | Ajustes | `/settings` → `/asistente?tab=configuracion` | `/app/settings`; local sections `negocio`, `whatsapp`, `avisos`, `integraciones`, `estado`, `cuenta`, `avanzado` | Create the actual settings destination and section navigation. Keep legal content at its existing protected route and preserve the account/legal links. |
| `ONBOARDING` | Puesta en marcha | `/onboarding` focused route under `(acme)` (issue #156) with the reconciled seven-step model | Focused top-level `/onboarding`; steps 1–7 are states of one route (`?step=1`…`7`) | Focused shell, draft save/resume, FAQ/preview/publish/health mechanics, real completion states, and disabled unsupported sections; future gap issues fill restaurant pack, hours, catalog, paired translations, safety rules, and scenarios. |
| `LEGAL` | Legal pages | `/privacy-policy`, `/terms`, `/data-rights` under `app/(acme)/(public)` using ACME `PublicPageLayout`/`PublicDocumentPage` (issue #157); `/settings/legal` still legacy editor | Unchanged public routes plus `/settings/legal` in Settings shell (#166) | No new public page is needed for this asset batch. Preserve fetch/fallback/DRAFT/ES-EN behavior and `/settings/legal` role access; `/data-rights` is informational ARCO contact/instructions with no fake form. |

### Page-versus-view rules

- **Reservas list, board, and detail** are views of `LEADS`, not three sidebar
  destinations.
- **Conocimiento → Preguntas / Información y políticas / Por enseñar** are tabs
  of `KNOWLEDGE`.
- **Asistente configuration sections** are local tabs or an internal subnav,
  not additional top-level sidebar items.
- **Ajustes sections** are local navigation within `SETTINGS`, not sidebar
  children.
- **Onboarding steps 1–7** are states of one focused route, normally addressed
  with `?step=1` through `?step=7`.
- **Probar asistente**, **publish review**, **status details**, and **mobile
  context** are overlays/sheets, not standalone pages.
- Future rentals and tours reuse the same routes with pack-driven labels and
  row formatters. Do not create parallel rental/tour page trees until their
  packs prove what varies.

## 4. Shared shell and reusable overlays

These are the assets that make the individual page specs consistent.

| Asset / component | Specification | ACME-UI starting point |
| --- | --- | --- |
| `AppShell` | Desktop sidebar 248 px, top bar 64 px, explicit scroll regions. Expanded by default at ≥1280 px; optional icon rail with tooltips; off-canvas drawer on medium screens; mobile top app bar + bottom navigation. | `SidebarProvider`, `Sidebar`, `SidebarInset`, `Sidebar*` primitives and `ShellLayout` structure. Replace the demo sidebar/header content. |
| `WasistantSidebar` | Logo/wordmark + real tenant name; Inicio, Bandeja, vertical work queue, catalog, Conocimiento, Asistente; secondary Ajustes/Ayuda only when Help exists; account menu. Badges: Bandeja = human replies; Reservas/Solicitudes = complete requests awaiting a decision; no urgent badge merely for unanswered knowledge. | ACME sidebar primitives; custom navigation data and badges. |
| `WasistantTopbar` | Page title/breadcrumb/back, assistant status pill with popover, persistent `Probar asistente`, and saved-drafts review only when applicable. No global ⌘K search, notification bell, or top-bar language switcher in V1. | `SiteHeader` structure only; use `Button`, `Popover`, `Badge`, and `DropdownMenu` for the custom actions. |
| `MobileNavigation` | Bottom tabs: Inicio · Bandeja · Reservas · Menú · Más. `Más` contains Conocimiento, Asistente, Ajustes, Probar, Ayuda (if real), and account. Conversation detail uses a contextual back button and a lead/context bottom sheet. | ACME `Sheet` and sidebar off-canvas behavior; custom bottom nav. |
| `AssistantSimulator` | Right sheet around 480 px on desktop or full-screen mobile; draft/published selector, reset, safe chat input, response metadata, sources, captured/missing lead fields, escalation result, and inactive/disconnected warning. Never sends a real WhatsApp message. | ACME `Sheet`/`Dialog`, `Card`, `Badge`, `Button`, `Textarea`; reuse the current preview behavior as the data adapter. |
| `PhonePreview` | Reusable WhatsApp-style phone/chat mockup for Asistente and onboarding. Shows the current draft's tone/language/reservation behavior and identifies the configuration source. | Custom composition using `Card`, chat bubbles, `Badge`; no ACME block supplies this. |
| `PublishReview` | Drawer for saved, unpublished changes with a single explicit `Publicar cambios` action. Ordinary unsaved form edits do not increment the counter. Publication and activation remain separate operations. | ACME `Sheet`, `Button`, `AlertDialog` for destructive/confirmation patterns. |
| `AssistantStatusPopover` | Status, WhatsApp connection state, last success/failure where available, suggested action, and service-health link. Never simulate a connected state. | ACME `Popover`, `Badge`, `Button`. |
| `ReservationDetail` | Full request and conversation context; staff confirm, propose another time, or decline here rather than confirming directly from Inicio. Incomplete requests remain separate and quieter. | ACME `MasterDetailBlock`/`Sheet`, `Card`, `FormField`, `Select`, `Button`. |
| `DataStates` | Pending skeletons matching real geometry, error with retry, context-specific empty states, and success. New-account and configured-but-no-activity Home states are different. | ACME `DataState`, `Skeleton`, `Empty`, `ErrorState`. |

## 5. Onboarding asset specifications

Use one focused route with seven step specs. The operational sidebar is absent;
the header contains the Wasistant mark, tenant name, autosave indicator, step
count/progress, and `Salir y continuar después`.

| Step | Required screen content | Completion / behavior to show |
| --- | --- | --- |
| 1 — Tu negocio | Business type, name, address, timezone, currency, languages, default language. Restaurant is the V1 option; other verticals only appear as real pack options or clearly disabled `Próximamente`. | Selecting a vertical creates editable tenant copies of the pack; it does not publish anything. Required facts and language/currency selections must be valid. |
| 2 — Horarios y reglas | Service blocks (Desayuno/Comida/Cena), weekdays, open/close times, holiday closures, last-seating offset, reservation policy, and progressively revealed optional policies. Support overnight service. | Hours must be explicitly confirmed and the reservation policy selected. Walk-in-only hides reservation capture and does not create a reservation queue. Optional unanswered policies remain drafts. |
| 3 — Tu menú | Optional categories and dishes with name, description, price, availability, service period, dietary tags, allergen review, and seasonal review date. `Agregar platillos ahora` / `Agregarlos después`. | Skippable; an empty catalog does not block the rest of onboarding. Empty allergen data means unknown, not allergen-free. Do not show a fake import button. |
| 4 — Revisa lo que sabe | Essential and suggested answers, with ES/EN panels and states such as ready, draft/missing information, and missing English translation. Translation is a suggestion, not automatic approval. | Advancing saves drafts only. Platform pack ownership and restaurant owner/admin approval are distinct. |
| 5 — Cómo responderá | Tone cards with samples, response length, languages/default language, fallback, reservation fields, and plain-language human-attention rules. | Reservation request completion must say the request was received but is not confirmed. Restaurant safety escalations cannot be disabled by the owner in V1. Advanced JSON/webhook/retention settings stay in Ajustes. |
| 6 — Pruébalo | Embedded draft simulator with one-click scenarios for hours, vegetarian options, a reservation request, and an allergy question. Show language, intent, source, captured/missing fields, escalation, and service warnings. | Require a lightweight successful reservation-request smoke test ending in “solicitud recibida, no confirmada.” Bad answers link to the relevant editor. |
| 7 — Revisa, conecta y publica | Summary with edit links, readiness checks, simulator result, and real WhatsApp connection state. Clearly separate setup complete, configuration published, and assistant live. | Contextual actions: save/exit with blockers; save and connect later; publish and activate when safe; activate an already published but inactive assistant. Manual/concierge WhatsApp connection must not look simulated. |

Global onboarding requirements for every step spec:

- Server-side draft saving as steps advance and after meaningful edits, plus
  local recovery for reloads/interruptions. Never autosave passwords.
- `Continuar` saves a draft; it does not publish. `Atrás` preserves entered data.
- Save/exit returns to Inicio with the exact pending step or the real next
  connection/activation action, rather than repeatedly sending the user through
  the wizard.
- Only owners/admins can edit and publish setup; operators get a read-only
  message when setup permissions are missing.
- Mobile uses one section at a time, sticky `Atrás / Continuar`, and a
  collapsible preview drawer.
- Completion screens differ for **live**, **ready but not connected**, and
  **saved incomplete** states.

## 6. ACME-UI block review and starter recommendation

Source: `jtanori/acme-ui`, `packages/registry/blocks` and the corresponding
contracts/docs. These are archetypes/demos, not Wasistant-specific pages.

> **Current pin (2026-12-31):** the plan is now pinned to ACME-UI `83b29a9`
> (`contractsVersion` 3.0.0, 61 registry items); the `8448a17` revision check
> below is retained as historical reference. Theme contract unchanged; see
> `wasistant-acme-adoption-plan.md` for the current audit.

### Revision check — `8448a17` (historical; supersedes `0bb0a17`, `51db31a`, `e9ef033`, `ed57e14`, and `8ec509d`)

Re-fetched `jtanori/acme-ui` `origin/main` at `8448a17`; the earlier
comparison is historical, and the Railway registry (`https://acme-ui-docs-production.up.railway.app/r/`)
matches all 58 local `8448a17` items. The current revision refines the
adaptation guidance:

- New `settings-layout` primitive provides consumer-controlled `sections`,
  `dirty`/`saving`, `onSave`/`onDiscard`, and danger sections; `SettingsBlock`
  composes it for its fixed demo model.
- Upstream publishes `theme-contract.json` + `check-theme.mjs`; Wasistant's
  frozen Warm Coral theme extends the pinned contract (150 required tokens, 115
  mappings, 74 contrast pairs), with ink `#292522` on `#F7F5F2` = 13.96:1 and
  a documented local 13.5:1 pair minimum; no official-checker pass is claimed
  unless rerun.
- Registry dependencies are namespaced (`@acme/*`); `shell`/`crud` are
  router-neutral; `SidebarProvider`/`ShellLayout` accept controlled state;
  `header`/`navbar`/`footer` are configurable/honest; auth contract documents
  `InputGroup`/change-password composition.
- `SettingsBlock` defaults, `dashboard`, `master-detail`/`three-column`/
  `empty-first`, `badge` soft pill radius, and shell `SiteHeader` search/
  `Kbd`/56 px remain limited/unchanged; base token files are unchanged and
  our `@ab/ui` parity gate passes latest components.

- `settings` / `settings-layout`: use `SettingsLayout` directly with custom
  `sections`, controlled `dirty`/`saving`, `onSave`/`onDiscard`, and optional
  danger sections. `SettingsBlock` still composes it for the fixed demo
  `SettingsValues`/density/storage figures; Wasistant maps its seven Ajustes
  sections and `TenantConfig`/draft-publish state into `SettingsLayout`.
- `auth` supports brand/provider/remember-me/forgot-password/legal slots plus
  `formError?`, and the later upstream `auth` expansion (`61cfcde`, deployed
  from `5cbec58`) adds change-password, recovery, reset, verification, and
  password visibility. Wasistant still composes consumer wrappers around the
  installed primitives to keep the email-bearing change-password contract and
  avoid unbacked remember-me behavior (#153).
- `crud` exports pure `CrudPage` with `ToggleGroup type="single"` status
  filtering and no Next imports; the seeded/URL demo moved to docs. `dashboard`
  remains a generic KPI/chart/invoice model. `sidebar` separates desktop
  `open` from mobile `mobileOpen`, starts the drawer closed with `inert`,
  closes on Escape/backdrop/desktop resize, uses a ref-counted body scroll
  lock, and now supports controlled `open`/`mobileOpen` props.
- `input-group` supports composite fields and accessible password adornments;
  the auth contract now documents this composition instead of calling it a
  future follow-up.
- Primitives from `51db31a` include `alert`, `progress`, `scroll-area`,
  `slider`, `toggle`, and `toggle-group`; earlier additions include
  `accordion`, `collapsible`, `command`, `form` (React Hook Form binding),
  `input-group`, `navigation-menu`, `pagination`, and `radio-group`. Their
  availability does not add Wasistant navigation or features automatically; the
  existing no-global-search/no-`Kbd` rule remains. Calendar/date-picker,
  combobox, and advanced data-table are still absent.
- `shell` is router-neutral (consumer `linkComponent`/`activePath`/`pathname`),
  but its default `SiteHeader` still renders search/`Kbd` at 56 px and its demo
  nav remains Acme-specific; Wasistant still uses its own shell wrapper.
- `navbar` is public marketing navigation with configurable `brandHref`;
  `header` accepts `className`, optional/real notifications, and real account
  menu items with controls rendered only for handlers; `footer` newsletter
  renders only with `onSubscribe` and exposes pending/done/error states. None
  replaces Wasistant's custom shell or real integration behavior.

The **restaurant-first frozen Warm Coral Hospitality plan (#312/#315/#316),
ten logical route groups, and page/view boundaries remain unchanged**. A two-screen ACME demo smoke check
covered Login and Ajustes only; it did not test a Wasistant implementation.

The earlier token synchronization updates still apply:

- `theme-base` defines `--radius-xs: 0.25rem`; Checkbox uses canonical
  `rounded-xs` instead of `rounded-[4px]`. Wasistant's theme must define the
  token explicitly for older Tailwind versions.
- `Kbd` uses canonical `text-xs` (12 px) instead of `text-[11px]`. Wasistant
  still omits `Kbd` and global shortcut UI because its direction excludes
  monospace and global ⌘K search.
- ACME's strict token-leakage audit requires semantic tokens and canonical
  utilities; pixel values in these documents remain design targets, not
  arbitrary-class instructions.

Wasistant intentionally uses its compact Warm Coral Hospitality radii:
12 px cards (`rounded-xl` / `--radius-xl`), 8 px controls (`rounded-lg`), 8 px
badges (`rounded-md`, not pill-shaped), and 4 px Checkbox (`rounded-xs`). Do
not replace these with arbitrary CSS classes or accidentally adopt ACME's
default 14 px card radius.

| ACME-UI block | Assessment | Reuse for Wasistant | Required adaptation / reason not to copy as-is |
| --- | --- | --- | --- |
| [`shell`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/shell/layout.tsx) | **Partial starter for this product** | Router-neutral `ShellLayout` scroll structure, sidebar/header primitives, controlled sidebar props, and corrected mobile drawer state. | Demo `SiteHeader` still renders search/`Kbd` at 56 px and demo nav content remains Acme-specific. Wasistant still needs its own nav, status/test/publish actions, and 64 px header wrapper. |
| [`navbar`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/navbar/page.tsx) | **Public marketing reference only** | Data-driven links, configurable `brandHref`, `NavigationMenu`, CTA slots, and mobile `Sheet` behavior. | It is not the authenticated app header; default links/CTAs are demo values and consumers must supply real destinations. Do not use as the operational sidebar. |
| [`header`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/header/page.tsx) | **New; adapt or omit** | Breadcrumb, sidebar-trigger, account-menu, notification primitives, and configurable `className`/optional controls. | Default is 56 px and passing `onOpenSearch` renders search/`Kbd`; build/adapt a 64 px Wasistant status/test/publish/account header without dead controls. |
| [`footer`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/footer/page.tsx) | **Public marketing reference only** | Link columns, social fallbacks, legal text, and accessible form primitives; newsletter renders only with `onSubscribe` (pending/done/error). | Demo content is not Wasistant's; omit for the authenticated app shell and never show success without a real callback. |
| [`dashboard`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/dashboard/page.tsx) | **Partial starter only** | `PageContainer`, `Card`, `Badge`, `DataState`, `Skeleton`, optional KPI goal `Progress`, and activity `ScrollArea` patterns. | Its KPI + chart + recent activity model and delta badges still do not match the operational Inicio slots. Replace the chart/feed, use only real metrics/goals, and do not invent trend data. |
| [`master-detail`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/master-detail/page.tsx) | **Best structural starter** | Reservas/Solicitudes list + detail and Conocimiento list + editor. | Add consumer-owned URL selection, custom item/detail renderers, and mobile detail route/sheet behavior. Its default stacked mobile layout is not enough for the inbox/lead workflows. |
| [`three-column`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/three-column/page.tsx) | **Reference, not a finished Bandeja** | The idea of composing list/detail/resources. | It wraps a generic master-detail and hides resources below `xl`; Bandeja needs a real chat thread, takeover/composer states, and a context sheet. Prefer a custom inbox grid using the current dashboard components as behavioral reference. |
| [`settings-layout`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/components/ui/settings-layout.tsx) | **Controlled layout starter** | Anchor nav, consumer `sections`, sticky SaveBar, danger sections, and `ToggleGroup`/`Slider`/`Progress` form patterns. | `SettingsLayout` owns no values/persistence/routing; Wasistant maps `TenantConfig`/draft-publish state for Negocio, WhatsApp, Avisos, Integraciones, Estado del servicio, Cuenta, and Avanzado, with role-aware forms and real health/legal states. |
| [`auth`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/auth/page.tsx) | **Installed source for the auth pages** | Centered auth shell plus login/change-password/recovery/reset/verification modes and accessible `InputGroup` password fields. | Wasistant uses installed primitives in centered Login and Change-password wrappers (`apps/dashboard`, #153), preserving the email field and avoiding the unbacked remember-me control; prompts 19/20 are now desktop-only. |
| [`crud`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/crud/page.tsx) | **Patterns only** | Pure `CrudPage` with filter toolbar, `ToggleGroup` status filtering, table states, bulk actions, and confirmation patterns for a future generalized catalog/work queue. | Users-specific demo; the seeded/URL demo lives in docs. Use callback adapters; menu and reservation screens need custom fields/cards and mobile card layouts. |
| [`empty-first`](https://github.com/jtanori/acme-ui/blob/main/packages/registry/blocks/empty-first/page.tsx) | **Useful primitives, wrong content** | `Empty`, `DataState`, and CTA composition. | Its project-specific content is not relevant. Use the primitives for new-account, no-activity, no-results, and error states. |

### Recommended composition

```text
SidebarProvider
  WasistantSidebar (ACME sidebar primitives + pack-driven navigation)
  WasistantTopbar (ACME Button/Popover/Badge + custom actions)
  main
    PageContainer / PageHeader / Card / Badge / DataState
    route-specific Wasistant composition

Overlays: Sheet for simulator, context, mobile details, and publish review
Forms: FormField + Input/Textarea/Select/Switch + validation messages;
  InputGroup for composite fields and optional form binding when needed
Onboarding: custom focused shell, with OnboardingBlock as a progress reference
```

### Page-to-component matrix

This is the handoff matrix for the specs; “custom” means a Wasistant adapter or
composition, not a rewrite of the ACME primitives.

| Page ID | ACME-UI pieces to use | Wasistant-specific composition to spec |
| --- | --- | --- |
| `AUTH-LOGIN`, `AUTH-PASSWORD` | `blocks/auth` candidate source; `Card`, `FormField`, `Input`/`InputGroup`, `Button`, `Alert` for form-level server errors | Custom split-screen login and real three-field password-change form, with validation/pending/error/success states, no password autosave, and no onboarding restart. |
| `HOME` | `PageContainer`, `PageHeader`, `Card`, `Badge`, `DataState`, `Skeleton`, `Progress`/`ScrollArea` where real | Fixed alert/workspace/metrics/knowledge/secondary slots and vertical row/metric formatters; not the generic dashboard chart; use only real goals/metrics. |
| `INBOX` | `MasterDetailBlock` and `three-column` as structural references; `Sheet`, `Button`, `Badge`, `Textarea`, `ScrollArea` | `ConversationList`, `ConversationThread`, `ContextPanel`, takeover/composer states, URL selection, polling adapter, and mobile context sheet. |
| `LEADS` | `MasterDetailBlock`; `crud` filter/state patterns; `Card`, `Table`, `Select`, `ToggleGroup` | Vertical work queue, reservation detail, complete/incomplete separation, optional board, and mobile cards/sheet. |
| `CATALOG` | `crud` patterns; `FormField`, `Input`, `Textarea`, `Select`, `Switch`, `AlertDialog` | Pack-driven category/dish fields, allergen review, availability/expiry, editor, and catalog empty/skipped states. |
| `KNOWLEDGE` | `MasterDetailBlock`, `Tabs`, `FormField`, `Input`, `Textarea`, `Badge` | Questions/Information/Por enseñar views, ES/EN editor, translation status, test/prefill, and draft/publish actions. |
| `ASSISTANT` | `settings` form/save patterns; `Card`, `Switch`, `Select`, `Slider`, `ToggleGroup` | Tone/length/language cards, reservation capture, safety rules, fallback, draft/published preview, and phone mockup. |
| `SETTINGS` | `SettingsLayout` controlled sections/SaveBar/danger layout; `Card`, `FormField`, `Popover`, `ToggleGroup`, `Slider`, `Progress` | Consumer-owned `TenantConfig`/draft-publish values adapter, real Negocio/WhatsApp/Avisos/Integraciones/Estado del servicio/Cuenta/Avanzado sections, role-aware forms, WhatsApp health, and account/legal links. |
| `ONBOARDING` | `OnboardingBlock` progress reference; `Card`, `Button`, `Sheet`; a custom accessible progress indicator using the same pattern | Focused seven-step shell, autosave/resume, editable pack copies, live preview, simulator, readiness checks, and explicit milestones. |

Keep ACME component source byte-identical where possible. Put the Wasistant
brand theme and consumer adapters outside ACME component files, following its
R34 customization rule. If a reusable Wasistant-specific block is later wanted,
that belongs in a separate ACME-UI contribution/change, not as an undocumented
edit to the copied components.

## 7. Graphic asset plan

### 7.1 Production rules

1. Create **one master style specification**, then one specification per screen.
   Do not use one giant prompt for all pages; that produces merged, inconsistent
   screens.
2. Use the same mock tenant and data across every screen. For the restaurant
   round, use Casa Pelícano as a restaurant, Carlos as operator, and a consistent
   set of reservations, conversations, menu items, and knowledge answers.
3. Use 1440 px-wide desktop frames and 375 px-wide mobile frames. A practical
   export starting point is 1440×1024 for app screens and 1440×900 for auth;
   these are working frames, not product constraints. Annotate the 248 px
   sidebar, 64 px top bar, and mobile bottom navigation.
4. Name assets by logical ID and state, for example:
   `WS-HOME-desktop-default.png`, `WS-INBOX-mobile-thread.png`,
   `WS-ONBOARDING-step06-mobile.png`, `WS-SIMULATOR-desktop-draft.png`.
5. For every data-driven screen, annotate pending, error/retry, empty, and
   success states where applicable. A static happy-path image is not a complete
   integration spec.
6. Use initials/avatar fallbacks and ACME/Lucide icons where possible. The V1
   custom graphic needs are primarily the brand mark, vertical-picker icons (if
   shown), and the phone/chat preview. A chart or bespoke illustration is not
   needed until there is real data and a defined purpose.

### 7.2 Recommended asset groups

| Group | Frames / states to specify | Mock content and integration notes |
| --- | --- | --- |
| Master + shell | Desktop expanded/collapsed, medium drawer, mobile drawer/bottom nav; status popover; account menu | Real tenant name in production; Casa Pelícano only in mocks. Show the correct badge rules and no dead Help/search controls. |
| Auth | Login desktop; change-password desktop (mobile deferred) | Centered ACME-UI auth composition; do not add registration or forgot-password screens without real flows. |
| Home | Desktop/mobile; service alert, setup incomplete, configured empty, normal activity | Restaurant pending reservations + human attention + defined metrics + Por enseñar. No arbitrary “hours saved” or unresolved resolution percentage. |
| Bandeja | Desktop three-column; mobile list, thread, context sheet; no selection; assistant-owned and human-owned composer; error/retry | Include a reservation request and a separate allergy/human-attention conversation so the two queues are visibly distinct. |
| Reservas/Solicitudes | Desktop list/board/detail; mobile list/detail sheet; complete and incomplete requests; empty/filter states | Staff review happens in detail. A request received by the assistant is not confirmed and does not automatically create an urgent Bandeja badge. |
| Menú/Catalog | Desktop/mobile list, category navigation, dish editor, empty/skipped catalog | Show dietary and allergen-review states, availability, service period, and seasonal review. No import control until import is implemented. |
| Conocimiento | Desktop/mobile Questions, Information & policies, Por enseñar, bilingual editor, prefill from an unanswered question | Show published/draft/missing-translation states and the distinction between a suggestion and an approved answer. |
| Asistente | Desktop/mobile configuration tabs and live phone preview; draft/published source | Tone, response length, languages, reservation capture, safety escalation, and fallback. Avoid duplicating timezone/hours editing from other pages. |
| Ajustes | Desktop/mobile section navigation and each real section; connection/error states | Negocio, WhatsApp, Avisos, Integraciones, Estado del servicio, Cuenta, Avanzado. Show manual/concierge connection accurately; preserve legal/account access. |
| Onboarding | Desktop/mobile specs for steps 1–7; at minimum produce detailed frames for steps 1, 4, 6, and 7 first, then reuse the shell for 2, 3, and 5 | Focused shell, live preview, save/exit/resume, draft-only steps, smoke test, readiness, and three distinct completion states. |
| Overlays | Simulator, publish review, status popover, reservation/context sheet | Specify focus, close behavior, mobile full-screen behavior, and draft/published metadata. These are components, not extra routes. |

### 7.3 Suggested priority

**P0 — needed before integration work:** master theme/shell, Login,
Change password, Home, Bandeja desktop/mobile, Onboarding steps 1/6/7,
Simulator, and the shared data states.

**P1 — next:** Reservas list/detail/board, Menú, Conocimiento, Asistente,
Ajustes, and the remaining onboarding/mobile frames.

**P2 — only after real packs/data exist:** rental/tour content variants,
availability/calendar UI, menu import, advanced automation/insights, and
additional custom illustrations.

## 8. Data and API dependencies to keep visible in the specs

The visual specs should not accidentally promise unsupported behavior. The
following items need an implementation/data decision before the corresponding
interactive page is considered complete:

| Area | Current baseline observed | Spec dependency |
| --- | --- | --- |
| Restaurant vertical data | Current config model is generic and does not show the full restaurant pack fields | Add/map vertical identity, business facts, service-block hours, policies, catalog, and pack version before wiring the new forms. |
| Reservas queue | Current leads/conversations are generic and Bandeja ownership is separate | Define reservation status/timestamps and the separate Reservas queue; do not overload conversation handoff state. |
| Inicio metrics | Current summary provides current counters, not all period/status-change data needed by the proposed cards | Use current operational totals or defer period metrics until the required timestamps exist. |
| Menú/Catalog | No catalog route was found in the inspected dashboard | Define catalog CRUD/API and mobile behavior before marking the page interactive. |
| Bilingual knowledge | Current knowledge items are locale-specific | Decide how ES/EN pairs are grouped/edited and how translation approval is represented. |
| Onboarding | Current wizard has an older seven-step model and publish flow | Reconcile progress derivation, vertical/hours/menu data, resumable drafts, and the new publish-versus-activate milestones. |
| WhatsApp activation | Current connection UI reports real health and does not provide self-serve connection | Keep manual/concierge language and define a real activation operation before showing a combined publish-and-activate action. |

## 9. Decisions to confirm before final graphic production

1. Approve the **teal + Plus Jakarta Sans** direction, or retain the repository's
   crimson/system-font direction. ACME's default blue/Inter theme should not be
   used accidentally.
2. Confirm **restaurant V1 mock data** and replace the tour-company examples in
   the early Stitch prompts.
3. Confirm whether to adopt the proposed **`/app/*` routes with legacy
   redirects**, or retain the current routes and treat the new names as logical
   labels only. Also choose the onboarding target route.
4. Confirm the **Reservas versus Bandeja badge rule** and the Home priority
   order. The recommended rules are separate queues and human-attention first.
5. Confirm which Inicio metrics have real data definitions; remove unsupported
   metrics from the final assets rather than designing around invented numbers.

## 10. Stitch handoff artifacts

The reviewed direction has been converted into exploratory Stitch artifacts:

- [`DESIGN.md`](../../DESIGN.md) — exploration master brief for the shared shell.
- [`STITCH-PROMPTS.md`](../../STITCH-PROMPTS.md) — sequential prompts for the shell,
  pages, onboarding steps, auth screens, and shared overlays.
- [`design-system/README.md`](../../design-system/README.md) — exploration
  specification and integration notes.
- [`design-system/tokens.css`](../../design-system/tokens.css) — deprecated
  pointer; canonical production theme is `packages/ui/src/theme.css`.
- [`design-system/components.md`](../../design-system/components.md) — component
  recipes and ACME block adaptation map.

These are exploration/reference artifacts only; they do not implement routes,
APIs, or a verified production design system, and they are not acceptance proof.
