Closes #

## Issue acceptance criteria

<!-- Copy the linked issue's acceptance criteria / checkboxes here. -->

- [ ]

## In scope

<!-- List the files/areas this PR is expected to change and why. One issue per PR. -->

-

## Out of scope / deferred

<!-- List known exclusions or review findings moved to follow-up issues. Link each follow-up issue. -->

-

## Verification

<!-- Commands run and results. The gate is pnpm verify (scripts/verify.sh). -->

- [ ] `pnpm verify` (or state what could not run and why — see AGENTS.md)

## Adversarial review

<!-- Attack your own diff before opening the PR (see AGENTS.md). Record each
     finding as fixed / deferred to follow-up issue / rejected with rationale. -->

- [ ] Scope: every changed file declared above; one issue per PR
- [ ] Security: no secrets/PII in logs, tenant isolation intact, no new public surface without explicit allow-list
- [ ] Edge cases: trailing slash, query strings, case sensitivity, unknown values, empty/error states
- [ ] Tests: a test or gate reproduces the bug / verifies the fix (or why it doesn't apply)
- [ ] Docs: commands, env vars, or contracts updated if changed

## Scope rule

If a fix or review finding falls outside the declared scope, either update the issue/scope before working on it or move it to a follow-up issue. Do not expand this PR into unrelated hardening or pre-existing machinery. Full criteria: `docs/definition-of-done.md`.
