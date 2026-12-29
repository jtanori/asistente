# #201 — Adversarial review: human-handoff enablement flow

## Plan reviewed
- See `docs/planning/production-ready-v1/201-handoff-flow.md`.

## Findings and dispositions
- **Security/validation:** No server/API relaxation. Webhook remains required for publish; no new public surface. Module/fallback rules remain enforced by `packages/config/src/validate.ts` and mirrored client-side. **Pass.**
- **Legacy config compatibility:** Normalization makes `handoff.enabled` or `human_handoff` fallback imply `modules.humanHandoff` and `handoff.enabled`, while leaving polite-decline configs untouched. A legacy config without a webhook still cannot publish and now shows the warning. **Pass; unit tests added.**
- **Cross-page ownership:** Webhook stays in Settings > Integraciones. Assistant/onboarding only show prerequisite guidance and a link; no duplicated editors. **Pass.**
- **UX edge cases:** Disabling handoff resets `human_handoff` fallback to avoid an invalid state; unchecking the `humanHandoff` module disables handoff and clears fallback. Save draft works before configuring the webhook; publish is visibly blocked rather than failing unexpectedly. Onboarding step 7 keeps the Complete action hidden while blocked. **Pass.**
- **Tests:** Added unit coverage for normalization, dependency helpers, and publish validation; E2E coverage for Assistant enablement/warning/draft payload/fallback, onboarding prerequisites/blocked publish, and Settings active-handoff warning. **Pass locally; CI authoritative.**
- **Disposition:** Proceed to PR.

## Round 1 review fixes
- Moved the missing-webhook warning next to the shared publish controls so it is visible on every Assistant tab (including Si no sabe after choosing human handoff). **Fixed.**
- Allowed authenticated access to `/settings` while onboarding is locked so the onboarding prerequisite link reaches the Settings-owned webhook editor; other auth-gated routes stay locked and unauthenticated `/settings` still redirects to login. **Fixed; middleware unit/E2E coverage added.**
