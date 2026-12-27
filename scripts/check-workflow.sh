#!/usr/bin/env bash
# Checks the workflow machinery itself without network access.
#
#   * `bash -n` on every scripts/*.sh — catches the syntax errors that would
#     otherwise surface the first time somebody runs a script.
#   * docs/definition-of-done.md exists (CI's Verify DoD step requires it).
#   * .github/ISSUE_TEMPLATE/*.yml parse as YAML (GitHub silently ignores
#     broken forms, so a typo here would disable the templates).
#   * CODEOWNERS mentions only the repo owner (no placeholder users).
#
# Used by scripts/verify.sh and by CI (.github/workflows/ci.yml).
# Modeled on jtanori/rust-admin scripts/check_scripts.sh.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

failures=0
pass() { printf '  ✓ %s\n' "$1"; }
bad() {
  printf '  ✗ %s\n' "$1" >&2
  failures=$((failures + 1))
}

# --- shell syntax -----------------------------------------------------------
for script in scripts/*.sh; do
  if bash -n "$script" 2>/dev/null; then
    pass "bash -n $script"
  else
    bad "bash -n $script (syntax error)"
  fi
done

# scripts/*.mjs: `node --check` parses without executing.
if command -v node >/dev/null 2>&1; then
  for script in scripts/*.mjs; do
    if node --check "$script" >/dev/null 2>&1; then
      pass "node --check $script"
    else
      bad "node --check $script (syntax error)"
    fi
  done
fi

# --- Definition of Done -----------------------------------------------------
if [ -f docs/definition-of-done.md ]; then
  pass "docs/definition-of-done.md exists"
else
  bad "docs/definition-of-done.md missing (CI Verify DoD step will fail)"
fi

# --- public legal markdown sources ------------------------------------------
for doc in privacy-policy.md terms.md data-rights.md; do
  if [ -f "docs/security/public/$doc" ]; then
    pass "docs/security/public/$doc exists"
  else
    bad "docs/security/public/$doc missing (legal pages render from it)"
  fi
done
if grep -q '^!docs/security/public/\*\*' .dockerignore 2>/dev/null; then
  pass ".dockerignore includes docs/security/public for the dashboard build"
else
  bad ".dockerignore must include !docs/security/public/** (dashboard Dockerfile copies it)"
fi
if grep -q '^!docs/testing/eval-questions.json$' .dockerignore 2>/dev/null; then
  pass ".dockerignore includes eval questions for the api image"
else
  bad ".dockerignore must include !docs/testing/eval-questions.json (api Dockerfile copies it)"
fi

# --- local agent verification policy is untracked ---------------------------
if grep -qx '\.agent-local\.md' .gitignore 2>/dev/null; then
  pass ".gitignore ignores local .agent-local.md policy"
else
  bad ".gitignore must ignore .agent-local.md (machine-specific agent policy)"
fi
if [ -f docs/agent-local.example.md ]; then
  pass "docs/agent-local.example.md exists"
else
  bad "docs/agent-local.example.md missing"
fi

# --- issue templates are valid YAML -----------------------------------------
# Fail closed: an unavailable parser must never turn into a silent pass.
if command -v python3 >/dev/null 2>&1 && python3 -c 'import yaml' >/dev/null 2>&1; then
  if python3 -c "
import glob
import yaml
for f in glob.glob('.github/ISSUE_TEMPLATE/*.yml'):
    with open(f, encoding='utf-8') as fh:
        yaml.safe_load(fh)
" 2>/dev/null; then
    pass "issue templates parse as YAML (python)"
  else
    bad "issue templates fail YAML parse (python)"
  fi
elif command -v ruby >/dev/null 2>&1 && ruby -ryaml -e 'exit 0' >/dev/null 2>&1; then
  if ruby -ryaml -e '
    Dir.glob(".github/ISSUE_TEMPLATE/*.yml").each { |f| YAML.load_file(f) }
  ' 2>/dev/null; then
    pass "issue templates parse as YAML (ruby)"
  else
    bad "issue templates fail YAML parse (ruby)"
  fi
else
  bad "no YAML parser available (python3+PyYAML or ruby+psych required)"
fi

# --- local gate and CI run the same commands --------------------------------
# The single source of divergence risk: somebody adds a check to
# scripts/verify.sh but not to CI (or vice versa), so "green locally" stops
# meaning "green in CI". Both files must contain every command below.
gate_commands=(
  "pnpm typecheck"
  "pnpm lint"
  "pnpm i18n:check"
  "pnpm --filter @ab/ui check:parity"
  "pnpm design:test"
  "pnpm test"
  "pnpm --filter @ab/dashboard build"
  "./scripts/check-dashboard-routes.sh"
  "pnpm --filter @ab/dashboard test:e2e"
  "./scripts/check-workflow.sh"
  "pnpm audit:gate"
  "pnpm secrets"
)
# Comments must not satisfy the check: strip them before matching, otherwise
# "pnpm test   # TODO wire this up" would count as wired up.
strip_comments() { sed -E 's/(^|[[:space:]])#.*$//' "$1"; }
VERIFY_CODE="$(strip_comments scripts/verify.sh)"
CI_CODE="$(strip_comments .github/workflows/ci.yml)"
for cmd in "${gate_commands[@]}"; do
  in_verify=0
  in_ci=0
  grep -Fq -- "$cmd" <<<"$VERIFY_CODE" && in_verify=1
  grep -Fq -- "$cmd" <<<"$CI_CODE" && in_ci=1
  if [ "$in_verify" -eq 1 ] && [ "$in_ci" -eq 1 ]; then
    pass "gate parity: $cmd"
  elif [ "$in_verify" -eq 1 ]; then
    bad "gate parity: '$cmd' is in scripts/verify.sh but not in CI"
  elif [ "$in_ci" -eq 1 ]; then
    bad "gate parity: '$cmd' is in CI but not in scripts/verify.sh"
  else
    bad "gate parity: '$cmd' is missing from BOTH verify.sh and CI"
  fi
done

# --- CI supplies the env verify.sh defaults --------------------------------
# apps/api/src/env.ts validates these at import time; if CI forgot one, the
# suite would fail there and pass locally (or the reverse).
env_vars=(
  DATABASE_URL DATABASE_URL_TEST META_APP_SECRET META_VERIFY_TOKEN
  WHATSAPP_ACCESS_TOKEN JWT_SECRET MAKE_WEBHOOK_SIGNING_SECRET
)
for var in "${env_vars[@]}"; do
  if grep -Eq "^[[:space:]]*$var:" <<<"$CI_CODE"; then
    pass "CI env: $var"
  else
    bad "CI env: $var missing from .github/workflows/ci.yml env block"
  fi
done

# --- pr-scope workflow logic ------------------------------------------------
# The scope contract is JavaScript embedded in YAML: nothing else lints it,
# and a broken regex either fails every PR or silently passes everything.
if command -v node >/dev/null 2>&1; then
  if node scripts/pr-scope-selftest.mjs >/dev/null 2>&1; then
    pass "pr-scope workflow self-test (linked issue + 7 sections)"
  else
    bad "pr-scope workflow self-test failed (run: node scripts/pr-scope-selftest.mjs)"
  fi
else
  echo "  ! node not available — skipping pr-scope self-test" >&2
fi

# --- CODEOWNERS has no placeholder users ------------------------------------
# Only rule lines count: comment lines may legitimately mention the old
# placeholder handles to explain why they were removed.
if grep -vE '^[[:space:]]*(#|$)' CODEOWNERS | grep -Eq '@(usuario|all-maintainers)'; then
  bad "CODEOWNERS still mentions placeholder users"
else
  pass "CODEOWNERS has no placeholder users"
fi

if [ "$failures" -gt 0 ]; then
  echo "check-workflow: $failures failure(s)" >&2
  exit 1
fi

echo "check-workflow OK"
