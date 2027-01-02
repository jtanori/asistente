# Issue planning & adversarial review policy

Optional issue sections added to `.github/ISSUE_TEMPLATE/{feature_request,bug_report}.yml`:
- **Risks / edge cases** — data/contracts, truthfulness, states, accessibility, test impact, rollback.
- **Plan review** — link/path to the development plan + adversarial review record, rounds and dispositions.

## Timing
- **Plan at issue creation:** scope, non-goals, acceptance criteria, risks/edge cases and plan location before filing.
- **Adversarial review before filing a new issue and after any plan update:** record findings/dispositions in the plan review doc; repeat only after substantive plan changes.
- **Update the plan before any code changes from an issue:** if scope/plan changes during implementation, update issue/plan and re-review before continuing.
- Implementation starts only when the plan/review is recorded and satisfied (per issue, one PR per issue; CI green).
