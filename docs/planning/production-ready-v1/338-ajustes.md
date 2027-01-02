# Plan — #338 Warm Coral Wave 2: Ajustes visual integration

## Context / dependencies

- Frozen source: prompts **12 (Sistema)**, **25 (Contenido legal)**, **26 (Contenido legal · Aprobar dialog)**, **27–31 (Sistema Avisos / Integraciones / Estado del servicio / Cuenta / Avanzado)**, **32 (Cambio de paquete dialog)**, **33 (Revisar y publicar)**; screenshots `08-ajustes-sistema.png` and secondary `25-*`–`33-*`.
- Requires #311 sidebar-only navigation/active headings and #330 shared components/status/lifecycle; tokens #316; mobile #313 deferred.

## Scope

- Update `components/settings/{settings-screen,settings-layout,legal-editor,integration-capabilities,use-tenant-config}.tsx` and remove `SettingsTabsNav` usage (#311); no internal section tabs; preserve section anchors, sticky savebar, role guards, unsaved guards, draft/publish behavior.
- Sistema: business profile/timezone/languages/retention; WhatsApp channel status/guidance; owner alert requirements; integrations separation (handoff vs lead/alert webhooks) and capability health; service health/status; account/language/legal link/logout; advanced JSON sync/validation; pack/vertical-aware copy and fields.
- Configuration lifecycle/status components: Producción v3, Borrador v4 No publicado, Cambios sin guardar, validation summary/jumps, draft-vs-published diff summary, Revisar y publicar panel, pack-change AlertDialog; save draft vs publish distinct; truthful statuses/no fake connect actions.
- Contenido legal: legal editor fields/documents ES/EN content selectors (keep content-level doc/locale tabs), DRAFT banner/status, approval dialog/self-approval/legal reviewer roles, warnings/missing docs/placeholders, save/approve states, loading/error/forbidden.
- Loading/error/empty/retry/saving states; i18n ES/EN; accessibility/focus/keyboard; no raw colors/arbitrary radii.

## Non-goals

- No API/schema/business-logic changes or new settings capabilities; no mobile redesign; no marketing/auth/onboarding pages; no changes to legal publication workflow/backend.

## Tests / verification

- Update/extend `e2e/settings.spec.ts`, `legal-editor.spec.ts`, `i18n.spec.ts`, `ui-quality.spec.ts`, `session-guard.spec.ts`, `shell.spec.ts`; preserve draft/publish/validation/webhook/role/legal/unsaved/savebar/shell tests and update assertions for removed SettingsTabsNav/active headings.
- Unit tests settings-issues/config-model/legal-docs remain green; token parity; dashboard typecheck/unit/ESLint/secrets/CI verify.
- Visual QA prompts 12/25–33 desktop; verify role guards/draft/publish truthfulness; no fake controls/raw colors/arbitrary radii.

## Risks / edge cases

- Settings/Legal are large; if planning/implementation shows excessive risk, split implementation into two sub-PRs/issues (Sistema vs Legal) before coding, but preserve one current issue acceptance/tracking unless maintainer approves split.
- Do not remove legal document/locale content tabs—only section navigation `SettingsTabsNav`; role-gated Legal sidebar remains.
- Approval dialog/role mode and DRAFT transitions must remain exact; no optimistic publish.
- Advanced JSON unknown keys/pack-change guard must be preserved.

## Acceptance mapping

- [ ] Sistema and Contenido legal views/dialogs/states match frozen prompts 12/25–33 and DESIGN.md using shared Wave 1 components.
- [ ] Existing settings/legal/role/draft/publish/validation/session tests preserved; tests updated; CI green.
- [ ] No API/schema changes/raw colors/arbitrary radii; no SettingsTabsNav/internal section tabs.
