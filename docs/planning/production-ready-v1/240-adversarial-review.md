# Adversarial review — #240

## Round 1 findings

| # | Finding | Disposition |
|---|---|---|
| 1 | Filtering base `leads` instead of `displayLeads` would make optimistic status updates/rollback inconsistent with active filters. | **Fixed in plan:** filter `displayLeads` after optimistic update; tests cover status change + failure rollback under status filter. |
| 2 | Filtering out selected lead could break detail actions or leave a dead selection. | **Fixed in plan:** selectedLead remains sourced from displayLeads (all leads) so detail/actions still work; list highlight only in filtered set; tests cover. |
| 3 | Query over arbitrary payload JSON could leak/handle unknown PII unpredictably. | **Fixed in plan:** match only displayed/supported fields via safe string conversion; no logging/API; no server search. |
| 4 | Changing PageLayout description could break existing exact “2 clientes” E2E; filtered empty could be confused with no leads. | **Fixed in plan:** keep existing count copy when no filters; add separate filtered count and filtered-empty + reset; tests for both states. |
| 5 | New labels could collide with per-lead status Select labels (`Estado de X`) or be inaccessible. | **Fixed in plan:** distinct filter labels (“Filtrar por estado” etc.), proper `Label`/ids, SelectField accessible names, mobile test. |

## Round 2

Re-checked optimistic filtering, list/board parity, accessibility, PII scope and
existing E2E promises. No further findings.
