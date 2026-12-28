# Production image for the operator dashboard (apps/dashboard, Next.js 15).
# Build context is the repo root: docker build -f apps/dashboard/Dockerfile .
# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
# Exact pnpm version from package.json "packageManager". Installed globally
# under /usr/local so the unprivileged `node` user can run it offline (no
# corepack download at container start).
RUN npm install -g pnpm@12.30.1
WORKDIR /app

# --- dependencies: only @ab/dashboard ---------------------------------------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/core/package.json packages/core/
COPY packages/config/package.json packages/config/
COPY packages/whatsapp/package.json packages/whatsapp/
COPY packages/ai/package.json packages/ai/
COPY packages/database/package.json packages/database/
COPY packages/ui/package.json packages/ui/
# No BuildKit cache mount here: Railway's builder rejects cache ids without its
# `s/<service-id>-` prefix, so keep the Dockerfile portable across builders.
RUN pnpm install --frozen-lockfile --filter @ab/dashboard...

# --- build: next build (non-standalone; `next start` serves the build) -----
FROM deps AS build
COPY tsconfig.base.json ./
COPY apps/dashboard apps/dashboard
COPY packages/config packages/config
COPY packages/core packages/core
COPY packages/ui packages/ui
COPY docs/security/public docs/security/public
RUN pnpm --filter @ab/dashboard build

# --- runtime ----------------------------------------------------------------
FROM base AS runtime
ENV NODE_ENV=production
ENV LEGAL_DOCS_DIR=/app/docs/security/public
WORKDIR /app
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 3000
CMD ["pnpm", "--filter", "@ab/dashboard", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
