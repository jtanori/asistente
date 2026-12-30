# Plan — #223 feat(knowledge): split ES/EN translation workflow and add missing-translation filtering

## Context and evidence

- `apps/dashboard/components/knowledge/knowledge-screen.tsx` has `KnowledgeView = "questions" | "information" | "gaps"` with tabs Preguntas / Por enseñar / Información y políticas.
- `KnowledgePairEditor` is rendered at the bottom of the “questions” panel, after the single-locale FAQ form/list. It computes `pairs` from active `items` and shows missing-translation notes per pair.
- `knowledge.comingSoon`, `knowledge.translation.title`, and `knowledge.translation.description` are stale i18n keys describing side-by-side translation review as coming soon.
- `KnowledgePairEditor` owns an internal draft and registers `useUnsavedChangesGuard(dirty, discardPair)`; switching tabs currently unmounts it and `changeView` only calls `confirmDiscard` when leaving `information`, so a dirty pair draft could be lost silently.

## Scope

- In scope: `apps/dashboard/components/knowledge/knowledge-screen.tsx`, `apps/dashboard/components/knowledge/knowledge-pair-editor.tsx`, `apps/dashboard/lib/i18n/messages/es.json` & `en.json`, Knowledge E2E/unit tests (likely `e2e/knowledge.spec.ts` if present or `assistant.spec.ts` sections).
- Out of scope: API/schema/pairing contract changes, translation automation/LLM, archive/list filters (#224), ACME route migration (#230), form UX (#238).

## Detailed implementation plan

1. **Add dedicated translation view/tab**:
   - Extend `KnowledgeView` to include `"translations"`; add tab button `id="knowledge-tab-translations"`, `role="tab"`, `aria-controls="knowledge-panel-translations"`, label from new key `knowledge.tabs.translations` (ES: “Traducciones ES/EN”, EN: “ES/EN translations”) or reuse pair title; keep existing tab order Preguntas / Traducciones ES/EN / Por enseñar / Información y políticas (or place after questions).
   - Move `<KnowledgePairEditor items={items} onChanged={loadItems} />` from the questions panel into the translations panel; remove duplicate `<hr>` if any.
   - Update test expectations that assume 3 tabs/pair editor visible while on Preguntas; add test asserting pair editor appears only in translations tab.
2. **Missing-translation count/filter inside `KnowledgePairEditor`**:
   - Derive `pairCount`, `missingPairs = pairs.filter((pair) => !pair.es || !pair.en)` from existing `pairs` data (no API change). Show count summary (e.g., “X pares · Y con traducción faltante”) and a filter control (Todas / Faltante) with accessible buttons/select; filter list accordingly and sort missing first if helpful.
   - Add explicit empty states: no pairs yet vs no missing translations when filter active; keep status badges ES/EN, edit button, and list aria-label. Keep pair editor form behavior/saveDraft/publish/conflict/error handling unchanged.
3. **Unsaved draft/tab guard**:
   - Generalize `changeView` to call `confirmDiscard(...)` when switching away from any view that may have unsaved changes (at least `information` and `translations`; use existing `useUnsavedChanges().confirmDiscard`/`hasUnsavedChanges`), so dirty `KnowledgePairEditor` draft triggers guard before unmounting. If user cancels, stay on current tab and preserve draft.
   - Optionally keep pair editor state mounted or lift state if tests require draft persistence across accidental tab switches; at minimum guard prevents silent loss. Consider adding saveDraft callback to pair guard if feasible without changing API.
   - Preserve FAQ form draft state (owned by parent `form`) and existing unsaved guard behavior; verify no double-dialog when leaving questions with dirty FAQ.
4. **Stale copy cleanup**:
   - Remove `knowledge.comingSoon` / `knowledge.translation.title` / `knowledge.translation.description` if no other references after this change (coordinate with #243; verify grep).
   - Add new ES/EN keys for tab label, count summary, filter labels, filtered empty states; `pnpm i18n:check`.
5. **Tests**:
   - Unit/E2E: tab navigation to translations, pair listing with complete/missing pairs, filter toggle showing only missing pairs, count updates after saving/creating missing translation via existing mocked API, empty states, unsaved guard on tab switch with dirty pair draft, keyboard/ARIA tabs.
   - Update existing `assistant.spec.ts` knowledge tab tests or add dedicated knowledge spec; ensure existing pair save/publish/conflict E2E still pass.

## Acceptance criteria mapping

- ES/EN translation workflow discoverable and separated from single-locale FAQ editing.
- Missing-translation count/filter works from real knowledge pair data; both locales editable side by side.
- Existing conflict/unsaved/session-guard behavior preserved; tests cover new navigation/filtering and guard; ES/EN parity and full CI green.

## Risks / rollback

- Risk: conditional unmount could lose internal pair draft; mitigated by generalizing confirmDiscard guard and tests; fallback lift state if test shows loss.
- Risk: tab count/ARIA mismatch breaks tests/accessibility; update `aria-controls`/`aria-labelledby` and role tabpanel for all views consistently.
- Rollback single PR revert; no API changes.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Draft loss | Moving `KnowledgePairEditor` into a conditional tab unmounts it and could silently discard dirty pair draft because `changeView` only guards `information`. | **Fixed in plan:** generalize tab change guard via `confirmDiscard` for translations/information; add E2E for cancel/preserve and discard. |
| 2 | Scope overlap | Removing stale `knowledge.comingSoon`/translation keys overlaps #243. | **Fixed in plan:** remove only keys made dead by this change after grep verification; note remaining cleanup in #243. |
| 3 | API/data | Missing count/filter could tempt new API endpoint or mismatched pair key logic. | **Fixed in plan:** reuse exact `pairId ?? id` grouping from existing `pairs` memo; no API change; tests cover single-locale pairs and both-locale pairs. |
| 4 | Accessibility/UX | Adding a fourth tab must preserve tablist/tabpanel IDs, arrow/keyboard semantics and mobile overflow behavior. | **Fixed in plan:** mirror existing tab markup/IDs; test ARIA and responsive overflow; visible count/filter labels. |
| 5 | Regression | Existing pair editor save/conflict flow must remain unchanged and tests may expect it in Preguntas. | **Fixed in plan:** move component intact without changing save flow; update E2E tests to open translations tab; add regression tests for save/publish/conflict. |
| 6 | Edge | Empty items/loading state: count and filter should not crash or show 0 as loaded while `items === null`. | **Fixed in plan:** handle `items === null` separately (loading/empty), show count/filter only with loaded pairs; test. |
