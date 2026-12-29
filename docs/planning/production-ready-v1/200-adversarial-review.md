# #200 — Adversarial review: sidebar collapsed-state persistence

## Plan reviewed
- See `docs/planning/production-ready-v1/200-sidebar-persistence.md`.

## Findings and dispositions
- **Root cause coverage:** All shell layouts mount `WasistantShell`. Legacy `(app)` layout lacked cookie read, causing defaultOpen=true and the provider effect overwriting `sidebar_state=true` on entering legacy routes. Fix covers acme app, acme legal settings and legacy app layouts via shared parser. **Pass.**
- **Route-group transitions:** Client navigation across `(acme)` and `(legacy)` triggers a new server layout render; both now read the request cookie and initialize with the same state. No provider remount can flip open state. **Pass.**
- **SSR/hydration/flicker:** Cookie is read only on the server and passed as `defaultOpen`; client does not read document.cookie, preserving SSR hydration parity. Missing/invalid cookie defaults to expanded. **Pass.**
- **Security/privacy:** `sidebar_state` is a non-sensitive UI preference; auth middleware and route gating unchanged; cookie remains SameSite=Lax and path=/. **Pass.**
- **Accessibility:** When collapsed, label spans are display:none. `SidebarMenuButton` will emit `aria-label` from its tooltip/label prop so links and disabled catalog keep accessible names; mobile off-canvas markup and focus behavior unchanged. **Pass.**
- **Edge cases:** Toggle writes `false`/`true` explicitly; parser treats only explicit `"false"` as collapsed; reload and full-document navigation honor cookie. **Pass.**
- **Tests:** Unit parser tests + Playwright collapse/navigation/reload/cross-group/accessible-name assertions; existing mobile test retained. **Pass; CI authoritative.**
- **Disposition:** Proceed to implementation.

## Implementation log
- Root cause confirmed: legacy `(app)` layout did not read `sidebar_state`, mounted `WasistantShell` expanded, and its persistence effect rewrote `sidebar_state=true`, resetting collapsed state when entering legacy routes.
- Fix implemented as planned; mobile drawer markup/tests untouched.
