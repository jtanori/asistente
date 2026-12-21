#!/usr/bin/env bash
# Kept for muscle memory: ci:local is now the same gate as `pnpm verify`.
# The single definition lives in scripts/verify.sh so local and CI can never
# drift apart (docs/workflow-plan.md §3).
set -euo pipefail
exec bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/verify.sh" "$@"
