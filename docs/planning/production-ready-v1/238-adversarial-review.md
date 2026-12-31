# Adversarial review — #238

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Naive duplicate check would flag the item being edited or compare across locales. | **Fixed in plan:** helper takes `excludeId`, compares same locale only, excludes archived/unloaded rows; tests cover edit/self/cross-locale. |
| 2 | Duplicate override flag could persist and silently suppress warnings for edited text or bypass conflict/unsaved guards. | **Fixed in plan:** confirmation keyed to form snapshot, reset on any field/form change/new/edit/discard/gap prefill; only bypasses duplicate warning; submit still uses existing API/conflict/guard path. |
| 3 | Making validation issues clickable could lose existing raw `question: Required` text/role alert/aria-describedby expected by E2E and accessibility. | **Fixed in plan:** keep raw issue label, role alert and initial focus; known issues are buttons focusing mapped fields, unknown stay text; preserve error ids/aria attributes. |
| 4 | Answer preview could imply live LLM/translation behavior or render unsafe HTML. | **Fixed in plan:** plain-text read-only preview only of current question/approved answer with truthful “once published” note; no HTML/suggestions/API calls. |
| 5 | Duplicate warning dialog/state could interfere with draft restore, gap prefill, conflict recovery or unsaved guards. | **Fixed in plan:** state reset points explicit; existing draft/conflict/unsaved paths untouched; E2E regression coverage listed. |

## Round 2

Re-checked helper semantics, confirmation lifecycle, error summary compatibility,
preview truthfulness and #239 dependency. No further findings.
