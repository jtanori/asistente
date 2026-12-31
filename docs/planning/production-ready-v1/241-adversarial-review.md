# Adversarial review — #241

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Bulk update with mixed owned/other-tenant IDs must not partially update or reveal foreign IDs. | **Fixed in plan:** single transaction + updated-count check, rollback on mismatch, opaque 404/422; integration tests for cross-tenant/no mutation. |
| 2 | Client-side selection could become stale after refresh/filters/delete and confirm hidden items unexpectedly. | **Fixed in plan:** explicit selection reconciliation and visible count behavior: drop missing IDs on reload, keep hidden selected with clear/count, confirm selected IDs only, tests. |
| 3 | Bulk UI optimistic mutation without rollback would violate safe error handling. | **Fixed in plan:** wait for API success then update items/clear selection; on error preserve selection and show Alert; pending disables actions; tests. |
| 4 | Filters could disrupt edit/delete form state or existing catalog CRUD/allergen semantics. | **Fixed in plan:** filter only affects rendered list/toolbar; form/delete state untouched; preserve price cents/allergen unknown/unreviewed display; existing E2E retained. |
| 5 | Bulk audit/validation limits and accessibility (selection labels, confirm dialog). | **Fixed in plan:** zod limits 1..100 unique UUIDs, per-item audit, accessible checkbox labels/count/confirm AlertDialog, mobile tests. |

## Round 2

Re-checked atomic/tenant safety, selection lifecycle, optimistic/error handling,
filter/edit coexistence and accessibility. No further findings.
