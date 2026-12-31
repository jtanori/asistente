# Plan — #238 Knowledge FAQ form UX: duplicate warning, validation summary, answer preview

## Context and evidence

- `apps/dashboard/components/knowledge/knowledge-screen.tsx`: single-locale form
  fields category/locale/question/answer with ids `categoria`, `idioma`,
  `pregunta`, `respuesta` and error ids `err-*`; `KnowledgeErrorSummary` shows
  raw `path: message` issues (E2E expects `question: Required` and
  `aria-describedby="err-question"`), focus effect on summary; submit sends to
  existing knowledge API and handles save/conflict/archive/restore/publish/draft
  restore/unsaved guard.
- `items` is the loaded active knowledge list (`knowledge` GET active excludes
  archived); editing item has `form.id`; locale `es|en`; gaps flow prefills form.
- No client-level validation summary mapping beyond server 422; no duplicate
  detection; no answer preview.

## Scope

- Add pure helpers (e.g. `lib/knowledge-faq.ts` + tests):
  - `normalizeKnowledgeQuestion` (trim, lower-case, strip diacritics/punctuation,
    collapse whitespace; align semantics with gap normalization while staying
    dashboard-local);
  - `findDuplicateKnowledgeItems(items, {question, locale, excludeId})` returns
    active items with same normalized question and same locale (exclude current
    editing id); no archived items (not loaded in active list), no cross-locale;
  - issue path→field id map for known paths (`category`→`categoria`,
    `locale`→`idioma`, `question`→`pregunta`, `answer`→`respuesta`, `pairId`→
    none/plain).
- Duplicate warning flow in `knowledge-screen.tsx`:
  - Before submitting a new/edited question, if duplicate matches exist and user
    has not explicitly confirmed override for current form snapshot, show an
    accessible warning (Alert + actions/AlertDialog): list matched question(s)/
    status/category, with “Seguir editando” (cancel, no request, keep focus/state)
    and “Guardar de todos modos” (sets confirmation keyed to snapshot then calls
    submit). Confirmation resets whenever question/locale/form id changes or form
    is discarded/new/edited/gap-prefilled; editing existing item does not warn on
    itself; concurrent server/conflict behavior unchanged (server still source of
    truth; 409 conflict path still works after confirm).
  - No API change; existing submit payload/session/unsaved/draft logic unchanged.
- Validation summary/focus:
  - Extend `KnowledgeErrorSummary`/usage so each known-path issue is an
    accessible button linking to/focusing the matching field (preserve raw issue
    text e.g. `question: Required`; unknown paths remain text); keep `role=alert`
    and initial focus on summary; clicking field doesn’t steal focus back; keep
    `aria-invalid` and `aria-describedby="err-*"` ids.
- Answer preview:
  - Add read-only preview panel/card labeled “Vista previa de la respuesta”
    showing current question, approved answer text (plain text, whitespace
    preserved, no HTML/LLM suggestions), locale label, and a truthful note that
    this is how the assistant will present the approved answer once published;
    render placeholder when question/answer empty; no live-region spam; responsive
    and accessible heading/region; no fake suggestions.
- i18n ES/EN keys for duplicate warning/actions/preview/empty/related states;
  keep existing copy/keys.
- Tests:
  - Unit helpers: normalization, duplicates same/different locale/exclude id/
    empty; issue map.
  - E2E assistant.spec knowledge tests: duplicate exact/normalized warning in
    ES/EN, cancel keeps form, override saves once, no warning when editing same,
    duplicate confirmation resets after field change/discard; validation summary
    clickable focus + existing `question: Required` assertion remains; preview
    updates/empty/plain text; conflict/draft restore/unsaved/archive tests remain
    green; mobile overflow; full CI gate.

## Out of scope

- LLM-generated answers/translations, knowledge API/schema changes, changing
  duplicate uniqueness server-side (email/preview only).

## Risks / dependencies

- Overlap with #230 migrated knowledge UI and #239 gap workflow; keep #238
  focused on form UX; `applyGapAsQuestion` resets duplicate confirmation/prefill.
- Preserve exact error text/id used by `ui-quality.spec` and assistant tests.

## Acceptance criteria mapping

- [ ] Duplicate warning works ES/EN with clear continue/cancel behavior, tests.
- [ ] Validation summary/focus + answer preview accessible/responsive.
- [ ] Existing draft/conflict/unsaved tests remain green; CI green.
