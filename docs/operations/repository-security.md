# Repository and branch security

> Operational baseline for `main` on GitHub. Settings are maintained in the
> repository/account UI or via GitHub API by the maintainer; this document
> records the expected state for solo-maintainer workflow without external
> approvals.

## Required files

- `SECURITY.md`: private reporting process (GitHub private vulnerability
  reporting, scope, expectations).
- `.github/dependabot.yml`: weekly version updates for npm/pnpm,
  github-actions and Dockerfiles, grouping minor/patch updates.
- `.github/workflows/ci.yml`, `pr-scope.yml`, `screenshots.yml`: explicit
  least-privilege permissions, concurrency and timeouts.

## GitHub repository settings (expected)

- **Private vulnerability reporting:** enabled.
- **Dependabot alerts:** enabled.
- **Dependabot security updates:** enabled.
- **Secret scanning:** enabled.
- **Secret scanning push protection:** enabled.
- Optional: secret scanning validity checks and non-provider patterns.
- **Code scanning / CodeQL default setup:** configured (JavaScript/TypeScript
  and Actions).
- **Actions default token permissions:** read-only; workflows declare explicit
  `permissions: contents: read` (elevate per job only when required).
- **Allow GitHub Actions to create/approve pull requests:** disabled.
- **Delete head branch on merge:** enabled.
- **Merge methods:** squash (repository default).

## Branch protection — `main` ruleset (single source of truth)

A single active repository **Ruleset** targets the default branch (`main`):

- block deletions and non-fast-forward/force pushes;
- require a pull request before merging;
- `required_approving_review_count: 0` and `require_code_owner_review: false`
  (solo maintainer; no external approval gate);
- `required_review_thread_resolution: true`;
- allowed merge method: `squash`;
- required status checks: `verify` and `PR scope contract`
  (`strict_required_status_checks_policy: true`);
- no bypass actors (rules apply to admins too) — safe for solo work because no
  rules require a second person; resolve review conversations before merge.

Do not keep a second classic branch protection on `main`; two overlapping
mechanisms have caused contradictory code-owner/check/bypass settings. If the
ruleset is ever replaced, configure the replacement first, verify it is
enforced on a PR, then remove the old mechanism.

## Routine maintenance

- Review Dependabot PRs and grouped minor/patch updates; keep `pnpm-lock.yaml`
  and GitHub Actions updated.
- Review CodeQL/secret scanning alerts and rotate any exposed secret
  immediately.
- Re-audit ruleset and repository settings after changing accounts/plans or
  adding collaborators.
