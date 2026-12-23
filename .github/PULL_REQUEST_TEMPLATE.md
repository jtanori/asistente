Closes #

## Issue acceptance criteria

<!-- Copy the linked issue's acceptance criteria / checkboxes here. -->

- [ ]

## In scope

<!-- List the files/areas this PR is expected to change and why. One issue per PR. -->

-

## Scope amendments

<!-- Any change to the linked issue acceptance/non-goals/areas must be approved
     by the maintainer BEFORE coding. Record it here; write "None" otherwise. -->

None

## Out of scope / deferred

<!-- List known exclusions or review findings moved to follow-up issues. Link each follow-up issue. -->

-

## Verification

<!-- Commands run and results. The gate is pnpm verify (scripts/verify.sh).
     On constrained local machines follow .agent-local.md if present: run
     targeted checks locally and declare that CI runs the full gate. -->

- [ ] Local targeted checks (list exact commands):
- [ ] CI full gate (`pnpm verify` / build / E2E) — pending or passed:

## Adversarial review

<!-- Attack your diff before opening the PR and repeat before every push
     (see AGENTS.md). Record each finding as fixed / deferred to follow-up
     issue / rejected with rationale. -->

- [ ] Scope: every changed file declared above; one issue per PR; no new API/UX/schema outside acceptance criteria
- [ ] Scope lock/amendments: any scope change approved before coding and recorded above
- [ ] Security: no secrets/PII in logs, tenant isolation intact, no new public surface without explicit allow-list
- [ ] Edge cases: trailing slash, query strings, case sensitivity, unknown values, empty/error states
- [ ] Tests: a test or gate reproduces the bug / verifies the fix (or why it doesn't apply)
- [ ] Docs: commands, env vars, or contracts updated if changed
- [ ] Re-ran adversarial review and updated dispositions before every push to this PR

## Review rounds

<!-- Max 2 review/fix rounds, then maintainer scope freeze. Record CodeRabbit
     status and each round's findings/dispositions. -->

- CodeRabbit: requested at PR creation; status: pending / completed / skipped (+ reason)
- Review rounds: 0/2
| Round | Findings | Fixed in-scope | Deferred (follow-up issues) |
|---|---|---|---|
| - | - | - | - |

## Scope rule

If a fix or review finding falls outside the declared scope, either update the issue/scope before working on it or move it to a follow-up issue. Do not expand this PR into unrelated hardening or pre-existing machinery. Full criteria: `docs/definition-of-done.md`.
