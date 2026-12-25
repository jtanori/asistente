# AGENTS.md — notes for coding agents working in this repository

## What this repo is (and is not)

Asistente Bilingüe: WhatsApp Business assistant (es/en) for small businesses.
The product is **`apps/api`** (Fastify, `:3001`) + **`apps/dashboard`**
(Next.js, `:3000`) + PostgreSQL. Packages in `packages/` are shared libraries.

**The app at the repo root (`src/`, `pnpm dev:legacy`) is V1 legacy with a
different DB/login. Do not run it, do not fix bugs in it, do not reference it
in new issues.** If an issue mentions `src/`, it is planning against the
wrong app — rewrite it against `apps/dashboard` / `apps/api`.

## Sandbox capabilities

- Node.js 24 LTS (`engines.node` ≥ 24.0.0) + pnpm 12.30.1 (`corepack enable`). `pnpm install --frozen-lockfile` works.
- Network allowlist: `github.com`, `codeload.github.com`, `api.github.com`,
  `registry.npmjs.org`, `pypi.org`. No other hosts.
- Docker/Postgres for integration tests: `pnpm db:up` (PostgreSQL on
  `127.0.0.1:55432`, isolated stack). If the test DB is unreachable,
  `scripts/verify.sh` fails with instructions — start it or say so.
- **Do not claim a check passed if it couldn't run.** If integration tests,
  the dashboard build, or any gate could not run in this environment, say
  "not verified locally — CI will run it" and use typecheck/lint/review as
  your local evidence.

## Commands (the gate is `pnpm verify`)

```bash
pnpm verify            # THE acceptance gate (scripts/verify.sh); CI is authoritative
pnpm typecheck         # tsc --noEmit (root + every package)
pnpm lint              # eslint .
pnpm test              # unit tests (no DB needed when DATABASE_URL_TEST is empty)
pnpm test:integration  # API integration suite vs real Postgres
pnpm --filter @ab/dashboard build   # production dashboard build
pnpm audit:gate        # dependency advisories vs docs/security/dependency-audit.md allow-list
pnpm secrets           # secret scan (scripts/secret-scan.mjs)
pnpm dev               # @ab/api :3001 + @ab/dashboard :3000 together
```

### Local verification policy (optional, untracked)

If `.agent-local.md` exists at the repository root, read it before running
verification commands. It may narrow what should run locally on a constrained
machine, but it must **never** weaken CI or modify `scripts/verify.sh`. See
`docs/agent-local.example.md` for the format.

- On a constrained machine: run targeted typecheck/lint/tests for the touched
  package/files locally; leave the full `pnpm verify`, dashboard production
  build, full Playwright E2E, heavy integration suites and CI-only gates to CI.
- The PR must state exactly which checks ran locally and that CI runs the full
  gate. Never claim a check passed if it was skipped or not run.
- `.agent-local.md` is ignored by Git (`.gitignore`); do not commit it and do
  not store secrets in it.

`scripts/verify.sh` is the single definition of the gate. CI
(`.github/workflows/ci.yml`) runs the same steps, and
`scripts/check-workflow.sh` fails if the two lists drift apart. **Never let
local and CI diverge** — if you add a gate, add it to both.

`verify.sh` exports the same throwaway env values that CI uses, because
`apps/api/test/shutdown.test.ts` spawns the real server and
`apps/api/src/env.ts` validates the environment. Without them, `pnpm test`
fails for environmental reasons, not because of your change.

In a sandbox without Docker/Postgres, run `SKIP_DB_TESTS=1 pnpm verify`: it
runs everything except integration tests, prints `SKIPPED`, and ends with
`⚠ … EXCEPT integration tests`. Say exactly that in the PR — never "all
checks passed".

## PR and review scope discipline

Every PR must stay bound to the acceptance criteria of its linked issue (see
`.github/PULL_REQUEST_TEMPLATE.md`, enforced by `.github/workflows/pr-scope.yml`).
Dependabot PRs (`dependabot[bot]` author and `dependabot/` head branch) are
exempt from the linked-issue/7-section body contract, but still require
`verify` green, resolved review conversations and maintainer review. Any
human-authored dependency PR uses the normal contract.

- **Scope lock before coding:** read the linked issue's acceptance criteria
  and non-goals; declare the allowed files/areas in the PR body. If the work
  needs a public API/contract change, schema migration, auth/shared-infra
  change, new UX flow, or an area not declared in the issue/plan, stop and get
  explicit maintainer approval **before coding**. Do not amend the issue/PR
  scope after the fact just to justify code already written.
- **Triage every review finding before fixing it:**
  1. **In-scope defect** — violates acceptance criteria or clearly required
     behavior; fix in this PR.
  2. **Regression caused by this PR** — fix in this PR.
  3. **New behavior, UX, architecture/hardening, pre-existing out-of-scope, or
     duplicate** — create/link a follow-up issue and defer it. Do not expand
     this PR to fix it here.
  4. **Rejected** — record rationale.
  `Minor` or `Quick win` is advisory: it is not automatic permission to expand
  the PR.
- **Hard review cap:** after **2 review/fix rounds**, stop and do a maintainer
  scope review. Only fix in-scope defects or PR regressions after that point;
  everything else is recorded as deferred/rejected with follow-up links. Do
  not request another full CodeRabbit review or reopen implementation for
  advisory hardening.
- Avoid touching shared infrastructure (auth/session, tenant isolation/RLS,
  webhook signature verification, DB schema/migrations, retention/backup)
  unless the linked issue explicitly requires it or the change is necessary
  for in-scope work or a PR regression. When such a change is necessary,
  keep it minimal, isolated, and tested.
- Before each push, compare the changed files against the declared scope.
  If unrelated areas appeared, split them into a separate issue/PR. Record any
  approved scope amendment in the PR's `Scope amendments` section.
- Keep **one issue per PR**; no opportunistic refactors or speculative hardening.
- In PR review replies/rounds, record the disposition of every finding
  (fixed / deferred to follow-up issue / rejected with rationale) rather
  than silently chasing or ignoring it. Resolve review threads once their
  disposition is recorded (branch protection requires resolved conversations).

### CodeRabbit review flow

- On PR creation, request review with `@coderabbitai review` and record the
  status. Use `@coderabbitai full review` only for the initial review or after
  an approved major rewrite/scope reset; use incremental review for normal
  follow-up pushes. Respect the 2-round cap above.
- If CodeRabbit is `SKIPPED` or rate-limited, retry when its window opens or
  record the limitation and proceed only after CI is green and prior review
  findings have been attended; never claim a review happened when it did not.
- Do not chase advisory findings across extra rounds: once deferred with a
  follow-up issue, do not re-open it unless new evidence shows a real security
  or data-loss regression introduced by this PR.

## Adversarial review before opening a PR and before every push

No PR is opened without an adversarial pass over the diff, recorded in the
PR body (*Adversarial review* section). Repeat the pass over the incremental
and cumulative diff **before every push to an open PR** and update dispositions:

1. **Scope:** every changed file declared in *In scope*? One issue per PR? Any
   new behavior/API/schema/UX not in acceptance criteria? If so, stop and
   follow the scope-lock/triage rules above.
2. **Security:** secrets, PII in logs, tenant isolation, webhook signature,
   new public surface.
3. **Edge cases:** trailing slash, query strings, case sensitivity, unknown
   enum values, empty/error states.
4. **Tests:** is there a test or gate that reproduces the bug / verifies the
   fix? If not, why doesn't it apply?
5. **Docs:** did commands, env vars, or contracts change without doc updates?
6. **Disposition:** every finding classified as fixed / deferred / rejected.

**Prove a gate can fail.** A new check that has only ever been seen passing
is unverified. Reintroduce the bug (or point the script at a stale server),
watch the gate go red, then restore. Do this when feasible locally; if the
constrained local environment cannot run the gate, document the expected
failure/red evidence and let CI provide the red→green result. Record the
evidence in the PR (`✗ /terms -> 307` style output).

## Issues

- One issue per PR. Issues need: description, reproduction steps, expected
  vs actual behavior, evidence (file:line, logs), and verifiable acceptance
  criteria. Use the forms in `.github/ISSUE_TEMPLATE/`.
- Never reference local paths outside the repo (e.g. `/Users/...`) as
  deliverables — everything must be reachable from the repo URL.
- Published legal/privacy text lives in the `legal_content` table (edited at
  `/settings/legal` by `admin`/`legal` platform roles); `docs/security/public/*.md`
  are the seed/fallback and versioned snapshot. Saving returns the content to
  DRAFT; only an explicit approval removes the DRAFT banner. Policy decisions
  and the security inventory still live in `docs/security/`.
