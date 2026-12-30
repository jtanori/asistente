# Plan — #227 feat(assistant): clarify preview uses saved draft/published config and add save-draft shortcut

## Context and evidence

- `PreviewTab` shows a status badge derived from `context` returned by `POST /assistant/preview`: `configSource` `"draft" | "published"`, version, knowledge counts; before the first preview response `context` is `null` and UI shows `preview.config.unknown` + hint “Para probar cambios sin guardar, guarda primero un borrador en Asistente.”
- PreviewSheet is opened from Home (`PreviewSheet` button), Assistant (`/assistant?preview=1`), and onboarding wizard step 6 (`PreviewTab` legacy variant). `PreviewTab` has no access to the Assistant draft state or save function.
- `AssistantScreen` opening preview while dirty calls `confirmDiscard(..., { target: "/assistant?preview=1" })`; `UnsavedChangesProvider` dialog already offers registered `saveDraft` from `useTenantConfigDraft` (save(false)) when available, so users can save before preview from Assistant. Preview must never include unsaved local edits silently.
- Home has no config draft context; preview uses server-side saved draft/published config.
- Stale `preview.upcoming.*` keys exist but are unrelated cleanup (#243).

## Scope

- In scope: `apps/dashboard/components/assistant/preview-tab.tsx`, `preview-sheet.tsx`, `assistant-screen.tsx` (optional return href/tab), ES/EN i18n, preview/assistant/home/onboarding E2E/unit tests, update mocks if `settings` fetch added by #226 or here.
- Out of scope: changing server preview resolution contract, sending real WhatsApp messages, persisting preview history server-side, sharing/merging draft state across screens (unless a small safe shared provider is needed; see plan decision).

## Detailed implementation plan

1. **Clarify status before and after first preview**:
   - Keep API-derived `context` as authoritative once a preview request returns (draft version/knowledge counts).
   - Before first response (or when preview is opened with no messages), show an honest status:
     - Fetch `GET /settings` in PreviewTab (reuse abortable helper from #226 if both implemented; settings response has `draft`, `published`, `draftVersion`, `publishedVersion`). Derive whether a saved draft exists → “Usando borrador guardado vX (no publicado)” else “Usando configuración publicada” else “Sin configuración publicada”; show knowledge draft notice? Without preview context counts unknown until first response; don't invent counts; show generic hint.
     - If fetch fails, show existing `preview.config.unknown` + hint; do not block composer.
   - Make copy explicit: “La prueba usa solo la configuración guardada (borrador guardado o publicada). Los cambios sin guardar no se incluyen.” Add `placeholder`/hint keys.
   - Keep API context badge after first response and preserve draft notice when `knowledgeDraft > 0`.
2. **Guided save-draft/return action**:
   - Add a clear action in preview context when status is unknown/published or draft notice shown: a button/link to go to the assistant editor to save a draft. Use existing `GuardedLink`/Next `Link` to `/assistant` (preserve current `tab` when opened from Assistant if feasible: pass `returnHref`/`assistantHref` prop from AssistantScreen via PreviewSheet; Home passes `/assistant`; onboarding has its own editor step so no link needed or link to `/onboarding?step=5`? keep optional).
   - If opened from Assistant with unsaved changes, keep the existing `confirmDiscard` save-draft dialog behavior; do not bypass it. Optionally, if a shared draft provider is introduced, add direct “Guardar borrador” only if it calls the same `save(false)` with session guard and updates state; otherwise a guided link is the safe accepted path per issue acceptance (“save-draft shortcut or clear guided action”).
   - Ensure action closes/leaves preview cleanly without losing edits: if Assistant has unsaved state, navigation is guarded by existing provider/confirmDiscard; from Home there are no local edits; preserve `next`/tab where possible.
   - Do not add a fake save button that does nothing or calls API without config payload/session guard.
3. **Status wording/props**:
   - Add optional `assistantHref`/`returnHref` prop through `PreviewSheet` → `PreviewTab` (default `/assistant`).
   - Update `PreviewSheet` call sites: `AssistantScreen` passes current `/assistant?tab=...` URL or `/assistant`; `HomeScreen` default `/assistant`; onboarding legacy preview can omit/have no link or link `/onboarding?step=5`.
   - Keep `preview.config.hint`/`unknown`/`draftNotice` keys updated; add `preview.config.savedOnly`/`goToAssistant` keys ES/EN.
4. **Tests**:
   - Unit/E2E preview tests:
     - Opening preview with published-only settings shows “using published” status before first message; with draft saved shows draft version; settings fetch failure shows fallback hint and composer still works.
     - After sending preview, API context badge overrides; knowledge draft warning still shown; retry/error states unchanged.
     - Guided action link href goes to `/assistant` (or preserves tab when from Assistant); no auto-save/fake button.
     - Assistant flow with unsaved changes opening preview still triggers existing save/discard dialog and does not silently include unsaved edits; onboarding preview still works.
   - Update mocks in preview/home/assistant specs for optional settings fetch; test mobile/accessibility labels.

## Acceptance criteria mapping

- Preview clearly distinguishes published vs saved-draft config and unsaved local edits before/after first preview, without fake counts.
- Save-draft shortcut/guided action available without losing unsaved edits or bypassing guards.
- Existing error/retry/pending/new-conversation/metadata behavior preserved; ES/EN parity; full CI green.

## Risks / rollback

- Risk: fetching settings adds latency/failure before preview; fallback text and non-blocking composer; abort on unmount; tests.
- Risk: duplicate settings fetch if #226 also fetches settings; share a single `usePreviewConfigContext` helper/hook used by both issues if sequential.
- Risk: navigation from preview in Assistant could bypass unsaved guard; use existing guarded navigation/confirmDiscard semantics; test.
- Rollback single PR revert; no API/schema changes.

## Adversarial review (round 1)

| # | Category | Finding | Disposition |
|---|---|---|---|
| 1 | Truthfulness | Before first preview context is null; deriving “published/draft” from settings might still mismatch server preview resolution if config changes concurrently. | **Fixed in plan:** treat settings-derived status as pre-first-preview hint, API `context` remains authoritative after request; if settings fails keep `unknown` + hint; test both. |
| 2 | Unsaved guard | A direct save button inside preview could save stale config or bypass session/unsaved guard because PreviewTab doesn't own draft state. | **Fixed in plan:** prefer clear guided link to assistant editor + existing confirmDiscard/saveDraft flow; only add direct save if using same guarded hook/state; explicitly reject fake/unwired save buttons. |
| 3 | Navigation | Link to `/assistant` from preview might lose active tab or trigger unsaved prompt from Home? | **Fixed in plan:** pass optional returnHref preserving tab where available; Home has no local edits; rely on existing guarded link behavior; test from Assistant and Home. |
| 4 | Duplicate requests | #226 also needs settings/pack; two independent fetches would duplicate calls/mocks. | **Fixed in plan:** design shared preview config hook/helper if both land; otherwise one fetch in PreviewTab feeds both pack and status; update all E2E mocks. |
| 5 | Scope/API | Could tempt changing preview API to return preflight context; not needed. | **Rejected/deferred:** keep existing `POST /assistant/preview` contract; no backend change unless future requirement proves unavoidable (would need API tests). |
| 6 | Regression/a11y/i18n | Status copy/action must be accessible, wrap on mobile, preserve ES/EN and existing preview tests. | **Fixed in plan:** add explicit labels/landmarks, test ES/EN/mobile and existing preview/onboarding specs; `i18n:check`. |
