#!/usr/bin/env bash
# Deploy one image tag on the Oracle Cloud Always Free host.
#
#   ssh deploy@<host> 'cd /opt/asistente && bash scripts/deploy-oracle.sh <git-sha>'
#
# CI uploads docker-compose.prod.yml, Caddyfile and this script before running
# it. Runtime config/secrets stay on the host (.env.production + secrets/*.txt).
set -euo pipefail

cd "${DEPLOY_DIR:-/opt/asistente}"

TAG="${1:-}"
if [[ -z "$TAG" ]]; then
  echo "usage: deploy-oracle.sh <image-tag>" >&2
  exit 2
fi

export IMAGE_TAG="$TAG"
COMPOSE=(docker compose -f docker-compose.prod.yml)

for file in docker-compose.prod.yml Caddyfile .env.production; do
  [[ -f "$file" ]] || { echo "[deploy] missing $file in $(pwd)" >&2; exit 1; }
done
for secret in \
  postgres_password database_url jwt_secret meta_app_secret meta_verify_token \
  whatsapp_access_token make_signing_secret llm_api_key; do
  [[ -f "secrets/$secret.txt" ]] || {
    echo "[deploy] missing secrets/$secret.txt (see docs/deployment/production-deployment.md)" >&2
    exit 1
  }
done

PREVIOUS_TAG=""
if [[ -f .deploy-history ]]; then
  PREVIOUS_TAG="$(tail -n 1 .deploy-history | awk '{print $2}')"
fi
PREVIOUS_IMAGE="$("${COMPOSE[@]}" ps -q api 2>/dev/null | xargs -r docker inspect -f '{{.Config.Image}}' 2>/dev/null || true)"

echo "[deploy] target tag: $TAG"
echo "[deploy] previous API image: ${PREVIOUS_IMAGE:-<none>}"

"${COMPOSE[@]}" pull api dashboard

# Back up before migrations (only when the API is already running).
if [[ -n "$("${COMPOSE[@]}" ps -q api)" ]]; then
  echo "[deploy] pre-migration backup"
  "${COMPOSE[@]}" exec -T api pnpm backup:create
else
  echo "[deploy] no running API — skipping pre-migration backup"
fi

# Migrations run in the new image, before the API is recreated. Migrations must
# stay backward compatible with the currently running version.
echo "[deploy] applying database migrations"
"${COMPOSE[@]}" run --rm --no-deps api pnpm --filter @ab/database db:migrate

echo "[deploy] recreating services"
"${COMPOSE[@]}" up -d --remove-orphans

echo "[deploy] waiting for health checks"
for _ in $(seq 1 30); do
  api_health="$(docker inspect -f '{{.State.Health.Status}}' ab-api 2>/dev/null || echo starting)"
  dashboard_health="$(docker inspect -f '{{.State.Health.Status}}' ab-dashboard 2>/dev/null || echo starting)"
  if [[ "$api_health" == "healthy" && "$dashboard_health" == "healthy" ]]; then
    printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$TAG" >> .deploy-history
    echo "[deploy] healthy — api=$api_health dashboard=$dashboard_health"
    if [[ -n "$PREVIOUS_TAG" ]]; then
      echo "[deploy] rollback: bash scripts/deploy-oracle.sh $PREVIOUS_TAG"
    fi
    exit 0
  fi
  sleep 5
done

echo "[deploy] FAILED health checks after 150s" >&2
"${COMPOSE[@]}" logs --tail=100 api dashboard >&2 || true
if [[ -n "$PREVIOUS_TAG" ]]; then
  echo "[deploy] rollback: bash scripts/deploy-oracle.sh $PREVIOUS_TAG" >&2
fi
exit 1
