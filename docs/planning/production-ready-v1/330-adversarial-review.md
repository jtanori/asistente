# Adversarial review — Warm Coral Wave 1 (#311/#330) and Wave 2 (#331–#338)

## Round 1 findings and dispositions

| # | Finding | Disposition |
|---|---|---|
| 1 | Wave 2 plans could duplicate shared status/component work or invent page-local primitives. | **Fixed in plans:** every Wave 2 issue states dependency on #330 Wave 1 shared components/status families and prohibits page-local color/radius/status primitives; #330 owns shared APIs, #311 owns layout/nav. |
| 2 | #311 and #332/#333/#335/#336/#338 overlap on removing tabs/headings/layout. | **Fixed in plans:** #311 owns structural navigation/headings/full-height contract; screen issues explicitly build on #311 and only integrate remaining visual/state details. |
| 3 | Bandeja allergy/handoff/ownership semantics could be conflated or rely on color alone; screenshots need truthful no-fake-delivery states. | **Fixed in plans:** #332 explicitly separates Danger stripe/badge, Warning handoff, Info-blue assistant ownership, Human indigo; requires text/aria labels and preserves #311 layout/send/handoff tests. |
| 4 | #334 Catálogo could absorb product roadmap features (#306/#303–#305) or violate allergen semantics. | **Fixed in plans:** Catálogo issue covers existing behavior/frozen prompts only; product phases explicitly deferred; declaration vs review status kept distinct and tested. |
| 5 | #337 Ayuda may not have all 18 published guides/content; risk of inventing content or dead links. | **Fixed in plan:** require content audit/map to real published guides; do not fabricate missing guides; record/defer content gaps while implementing existing guides/search/article patterns; test real anchors/links. |
| 6 | #338 Ajustes is large (Sistema + Legal) and removing tabs could remove legal document/locale selectors or break role/draft/approval flows. | **Fixed in plan:** remove only `SettingsTabsNav`/section tabs, keep legal content selectors and role guards/draft/publish/approval flows; allows split into Sistema/Legal sub-PRs/issues only if needed before coding; no backend changes. |
| 7 | #331/#333/#336/#338 heading changes could create duplicate `h1` or break shell/accessibility tests after #311. | **Fixed in plans:** each requires accessible heading/landmark consistency with shell topbar/full-height contract; E2E/heading tests updated; no duplicate h1. |
| 8 | Screen plans could change API/session/optimistic/validation behavior while restyling. | **Fixed in plans:** all issues explicitly preserve existing API/contracts/data, optimistic rollback, deep links/guards, session/role checks, i18n and tests; non-goals forbid schema/business-logic changes. |
| 9 | #330 lacks concrete component API boundary and could become an open-ended refactor. | **Fixed in plan:** #330 scopes shell visual alignment, existing primitive audit, and named status families only; no screen-specific redesigns, no API/schema; parity/visual tests required; Wave 2 consumes documented APIs. |
| 10 | Wave plans live only in `/Users/dev/.opencode/plan` while repo PR contract expects planning docs in `docs/planning/...`; `.agent-local.md` cannot be edited in Plan mode. | **Disposition:** when switching to implementation mode, copy each plan/review into its issue PR/planning docs (or attach summary) per repo convention and update `.agent-local.md` sequence then; no files were modified during Plan mode. |

## Round 2

Re-checked dependencies (#311 → #330 → #331–#338), frozen prompt/screenshot ownership (1–61 accounted for), status semantics/accessibility, test preservation, product/mobile/marketing exclusions, and content-gap handling for Help. No further plan-level findings. Implementation must still perform per-PR adversarial diff review and CI verification.
