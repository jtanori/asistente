# Adversarial review — #232

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Adding Help/status links inside `IntegrationCapabilities` breaks the existing “no links/buttons in capabilities” read-only guarantee and E2E. | **Fixed in plan:** capabilities remain completely non-interactive; Help/status links live in the WhatsApp/Integrations section wrapper outside `[data-slot="integration-capabilities"]`. |
| 2 | Copy like “connect WhatsApp” or support contact promises could imply a UI action or unsupported channel. | **Fixed in plan:** copy explicitly says connection is support-managed and cannot be initiated in the panel; only links to existing status/Help anchors are rendered. |
| 3 | Showing raw health reasons/alerts could leak error internals or diverge from the real health card copy. | **Fixed in plan:** use a shared translated health formatter with allowlisted fields and unit tests; no raw error payloads/secrets. |
| 4 | Independent loading/error states could show contradictory WhatsApp status in the two Settings sections. | **Fixed in plan:** both use the same `useShellHealth` data/helpers and specified loading/error/retry states; tests cover each combination. |
| 5 | Future providers might accidentally gain interactive controls/links. | **Fixed in plan:** explicit test assertions for no buttons/links inside capabilities and `aria-disabled=true` on future cards. |

## Round 2

Re-checked health-state truthfulness, link placement/anchor validity, accessibility,
existing read-only test constraints, and separation from #233. No further findings.
