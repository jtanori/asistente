# Production image for the Fastify API (apps/api).
# Build context is the repo root: docker build -f apps/api/Dockerfile .
# syntax=docker/dockerfile:1

FROM node:26-alpine AS base
# Exact pnpm version from package.json "packageManager". Installed globally
# under /usr/local so the unprivileged `node` user can run it offline (no
# corepack download at container start).
RUN npm install -g pnpm@12.30.1
WORKDIR /app

# --- dependencies: only @ab/api and its workspace dependencies -------------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/core/package.json packages/core/
COPY packages/config/package.json packages/config/
COPY packages/whatsapp/package.json packages/whatsapp/
COPY packages/ai/package.json packages/ai/
COPY packages/database/package.json packages/database/
# No BuildKit cache mount here: Railway's builder rejects cache ids without its
# `s/<service-id>-` prefix, so keep the Dockerfile portable across builders.
RUN pnpm install --frozen-lockfile --filter @ab/api...

# --- runtime: API sources + postgres client (backup/restore scripts) ------
# No build step: the API runs TypeScript through tsx from the workspace.
FROM base AS runtime
# pg_dump / pg_restore / psql are required by scripts/backup.ts and restore.ts.
RUN apk add --no-cache postgresql-client
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app /app
COPY --chown=node:node tsconfig.base.json ./
COPY --chown=node:node packages packages
COPY --chown=node:node apps/api apps/api
# Eval harness reads docs/testing/eval-questions.json (scripts/ai-eval.ts).
COPY --chown=node:node docs/testing/eval-questions.json docs/testing/eval-questions.json
USER node
EXPOSE 3001
CMD ["pnpm", "--filter", "@ab/api", "start"]
