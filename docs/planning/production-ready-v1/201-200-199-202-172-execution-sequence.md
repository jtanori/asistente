# Execution sequence — #201 → #200 → #199 → #202 → #172

> **Status:** planning (not yet implemented). Sequence optimized for quick
> wins + user value, with zero overlap between consecutive issues.
> **Gate:** every issue closes only when `pnpm verify` passes locally and in
> CI, per `docs/definition-of-done.md`. One issue per PR, each with its own
> plan doc and adversarial review.

## 1. Preconditions (verified 2026-12-29)

- Branch `arena/33d78f5d-asistente` is clean, branched from
  `482040c` (`feat(leads): expand reservation requests … (#170) (#203)`).
- **#168** (ES/EN knowledge pairs + structured policies) is merged — PR #198.
- **#170** (reservation requests: list/board/detail/staff actions, pending
  reservations metric/query) is merged — PR #203.
- Both are prerequisites of #172; #172's data sources exist on `main`, so the
  sequence below needs no upstream work.
- `docs/planning/production-ready-v1/` already holds per-issue plans
  (`168-…`, `170-…`); the five issues below have no plan docs yet.

## 2. Sequence and rationale

| # | Order | Issue | Type | Why here |
|---|-------|-------|------|----------|
| 1 | 1st | **#201** fix(assistant): repair human-handoff enablement flow and validation guidance | bug, priority-high | Highest value/effort ratio: user-facing bug in a core assistant setting. Focused fix (validation + UX + tests) in Assistant/Settings/API. No layout or shell work, so it touches a disjoint area from the rest. |
| 2 | 2nd | **#200** fix(shell): preserve collapsed sidebar state across navigation | bug | Small, isolated shell fix with immediate perceived quality on every page. Touches only the shell/sidebar layer, disjoint from #201 and from the page layouts #199 will standardize. |
| 3 | 3rd | **#199** refactor(dashboard): standardize authenticated page layout and settings/legal distribution | enhancement | Defines the shared page-layout contract (heading/description, local nav, cards, actions). Best done after the shell state fix (#200) is settled, so it standardizes on a stable shell. Creates the layout contract that #202's help slots and #172's Home widgets will consume. |
| 4 | 4th | **#202** feat(dashboard): add standardized contextual help and Help page | enhancement | Highest user-value feature of the batch, but it *adds guidance slots* to pages. Doing it after #199 means help lands inside the shared layout contract instead of fighting per-page layouts; doing it after #201 means the handoff help references the already-fixed flow; the sidebar/user-menu Help link lands on the already-fixed sidebar (#200). |
| 5 | 5th | **#172** feat(home): add restaurant metrics, pending reservations, and knowledge improvement widgets | enhancement | Now unblocked by #168/#170 (both merged). Largest of the five and the only one adding new data-backed widgets; last so its Home widgets adopt the #199 layout contract from the start and can reference the #202 help system. |

**Conflict-avoidance matrix (files/areas touched):**

| Area | #201 | #200 | #199 | #202 | #172 |
|------|------|------|------|------|------|
| Assistant config / validation (`components/assistant/*`, `lib/config-model.ts`, `packages/config/src/validate.ts`, handoff API tests) | **primary** | — | audit only | help slots | — |
| Shell / sidebar (`components/shell/*`, `components/ui/sidebar.tsx`, `(acme)`/`(legacy)` layouts) | — | **primary** | page layouts (audit) | Help link + nav | Home layout |
| Settings / legal screens (`components/settings/*`, `legal-editor.tsx`) | webhook dependency context | — | **primary** | help slots | — |
| New `/help` page + help primitives | — | — | contract input | **primary** | references |
| Home (`components/home/*`) | — | — | layout audit/contract | help slots | **primary** |
| API / data (pending reservations, knowledge gaps) | validation only | — | — | — | **primary** (queries/metrics) |

Consecutive issues share no primary files. The only intentional handoffs:
#202 consumes the #199 layout contract and #201's fixed handoff flow;
#172 consumes #199's contract, #202's help, and #170's pending-reservations
query. Each handoff is additive, so merging in order avoids rework.

## 3. Per-issue plan

### 1st — #201: human-handoff enablement flow (fix, priority-high)

**Goal:** enabling "pasar a un humano" never produces an unexplained save
failure or a dead-end "go to Settings" message.

- **Scope:** investigate handoff enablement across Assistant, Settings, and
  API validation; make the flow coherent (in-place guidance, clear
  blocking/required-field experience before save, or contract change with
  product approval); preserve server-side validation, tenant isolation, and
  draft/publish semantics.
- **Primary files:** `apps/dashboard/components/assistant/assistant-config.tsx`,
  `apps/dashboard/lib/config-model.ts`, `packages/config/src/validate.ts`,
  handoff-related API routes/tests.
- **Tests:** API/E2E for enable/disable, missing webhook/module, validation
  messaging, draft/publish; ES/EN i18n.
- **Exit criteria:** acceptance criteria of #201 met; `pnpm verify` green;
  no Settings-owned editor duplicated in Assistant.

### 2nd — #200: preserve collapsed sidebar state (fix)

**Goal:** collapsed sidebar survives navigation and reloads; only an explicit
toggle changes it.

- **Scope:** `SidebarProvider`/`WasistantShell` state initialization and
  persistence across route groups (`(acme)` and `(legacy)`), navigation
  links, and full reloads; no layout flicker; mobile drawer untouched.
- **Primary files:** `apps/dashboard/components/shell/wasistant-shell.tsx`,
  `apps/dashboard/components/ui/sidebar.tsx`, both `(app)/layout.tsx`.
- **Tests:** E2E regression for collapse → navigate (sidebar link and
  in-page link) → collapse → reload; accessible labels/badges intact.
- **Exit criteria:** acceptance criteria of #200 met; `pnpm verify` green.

### 3rd — #199: standardize authenticated page layout (refactor)

**Goal:** one shared page-layout contract; Settings > Legal keeps the Settings
section navigation and identical distribution as Settings root.

- **Scope:** define the reusable consumer page-layout contract (title/
  description, optional local section nav, content cards, sticky actions,
  responsive); apply to Settings and Settings > Legal; audit/align `/`,
  `/inbox`, `/leads`, `/knowledge`, `/assistant`, `/settings`,
  `/settings/legal` without redesigning content.
- **Primary files:** `apps/dashboard/components/settings/*`
  (`settings-screen.tsx`, `settings-shell.tsx`, `acme-settings-shell.tsx`,
  `legal-editor.tsx`) + new shared layout wrapper; page-level adjustments.
- **Tests:** shared layout + legal settings navigation/distribution tests;
  mobile 360/390 px no overflow; existing E2E selectors unchanged.
- **Exit criteria:** acceptance criteria of #199 met; `pnpm verify` green.
- **Note:** this is the contract the next two issues consume — document the
  wrapper's API (slots, props) in the plan doc so #202/#172 can use it.

### 4th — #202: contextual help + Help page (feat)

**Goal:** a real `/help` destination reachable from the sidebar/user menu,
with standardized contextual guidance on configuration pages.

- **Scope:** reusable help primitives (`HelpTip`/popover, contextual
  notices, empty/error guidance) on ACME primitives + `@ab/ui` tokens with
  accessible triggers and ES/EN copy; `/help` page with task-oriented
  guidance (setup, knowledge, assistant behavior, handoff, policies,
  WhatsApp/health, account/legal); contextual help on Assistant tabs
  (incl. handoff requirements — now referencing the #201 flow), Settings
  sections, Knowledge Information/policies, onboarding.
- **Primary files:** new `/help` route + new help components; sidebar/user
  menu link; help slots added to pages standardized in #199.
- **Tests:** E2E for Help navigation, contextual help accessibility
  (Escape/focus, reduced motion), i18n parity, no dead links.
- **Exit criteria:** acceptance criteria of #202 met; `pnpm verify` green.

### 5th — #172: Home metrics, pending reservations, knowledge widgets (feat)

**Goal:** real, documented Home metrics and widgets — no invented
percentages/trends.

- **Scope:** document metric definitions/sources/time ranges; API/query
  support for pending reservations (from #170's schema) and knowledge
  improvement signals (from #168); Home widgets/alerts with
  loading/error/empty/success states; navigation/filters to `/inbox` and
  `/leads`; unsupported widgets stay disabled until data exists.
- **Primary files:** `apps/dashboard/components/home/*` (`home-screen.tsx`,
  new widgets), Home API queries, Home E2E; widgets use the #199 layout
  contract and can link to #202 help.
- **Tests:** fixtures per metric definition; E2E for widgets and
  empty/error states; permissions/tenant isolation checks.
- **Exit criteria:** acceptance criteria of #172 met; `pnpm verify` green.

## 4. Execution rules

1. **One issue per PR** on this branch; each PR links exactly one issue
   (`Closes #N`) with the 7-section body enforced by `pr-scope.yml`.
2. **Merge the PR before starting the next issue** — the sequence's
   conflict-avoidance only holds if each contract/fix is landed first
   (#199 before #202/#172, #201 before #202, #200 before #202's nav link).
3. **Gate before moving on:** `pnpm verify` green locally, plus adversarial
   review recorded in the per-issue plan doc (repo convention:
   `docs/planning/production-ready-v1/<issue>-<slug>.md`).
4. **No scope creep:** each issue implements only its own acceptance
   criteria; cross-issue findings become follow-up issues, never bundled
   into the current PR (DoD §1).
5. **Legacy `src/` untouched** (AGENTS.md): all work targets
   `apps/dashboard` + `apps/api`.

## 5. Risks and mitigations

- **#202 scope drift** (help slots everywhere can balloon): cap at the
  configuration-heavy pages named in the issue; one PR, no page-content
  rewrites.
- **#199 audit breadth** (7 pages): the audit is alignment-only; if a page
  needs more than the wrapper, note it as a follow-up instead of expanding
  scope.
- **#172 metric definitions need product approval** (out of scope otherwise):
  land the widget shells + documented definitions first, keep unsupported
  widgets disabled until approved.
- **#201 contract change** (adjusting validation instead of UX): requires
  explicit product approval per the issue; default is the UX/guidance fix.

## 6. Next actions

1. Approve this sequence.
2. Start #201: write `docs/planning/production-ready-v1/201-human-handoff-flow.md`
   and implement.
3. Repeat per-issue plan docs and PRs in the order above.
