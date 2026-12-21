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

# --- Definition of Done -----------------------------------------------------
if [ -f docs/definition-of-done.md ]; then
  pass "docs/definition-of-done.md exists"
else
  bad "docs/definition-of-done.md missing (CI Verify DoD step will fail)"
fi

# --- issue templates are valid YAML -----------------------------------------
if command -v python3 >/dev/null 2>&1; then
  yaml_status=0
  python3 -c "
import sys
try:
    import yaml
except ImportError:
    sys.exit(2)
import glob
for f in glob.glob('.github/ISSUE_TEMPLATE/*.yml'):
    yaml.safe_load(open(f))
" 2>/dev/null || yaml_status=$?
  case "$yaml_status" in
    0) pass "issue templates parse as YAML" ;;
    2) echo "  ! PyYAML not available — skipping YAML parse (CI must catch it)" >&2 ;;
    *) bad "issue templates fail YAML parse" ;;
  esac
else
  echo "  ! python3 not available — skipping YAML parse (CI must catch it)" >&2
fi

# --- local gate and CI run the same commands --------------------------------
# The single source of divergence risk: somebody adds a check to
# scripts/verify.sh but not to CI (or vice versa), so "green locally" stops
# meaning "green in CI". Both files must contain every command below.
gate_commands=(
  "pnpm typecheck"
  "pnpm lint"
  "pnpm test"
  "pnpm --filter @ab/dashboard build"
  "./scripts/check-dashboard-routes.sh"
  "./scripts/check-workflow.sh"
  "pnpm audit:gate"
  "pnpm secrets"
)
for cmd in "${gate_commands[@]}"; do
  in_verify=0
  in_ci=0
  grep -Fq -- "$cmd" scripts/verify.sh && in_verify=1
  grep -Fq -- "$cmd" .github/workflows/ci.yml && in_ci=1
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
