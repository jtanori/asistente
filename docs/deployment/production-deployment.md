# Despliegue a producción — Railway Hobby

> **Estado:** guía operativa del stack en producción. Railway Hobby es el host
> único; los artefactos históricos de Oracle Cloud están archivados en
> `docs/archive/oracle/` y no los usa CI ni la operación actual. El repositorio
> incluye los Dockerfiles, el workflow de CI y la configuración de servicios.
> La cuenta de Railway, el dominio (`wasistant.com`), los DNS y las
> credenciales de proveedores los provisiona el operador.

## Decisión de arquitectura

| Pieza | Elección | Motivo |
|---|---|---|
| Host | **Railway Hobby** (~$5/mes con crédito de uso incluido) | Dominios propios sobre contenedores, servicios siempre activos, Postgres gestionado con volumen, despliegue desde CI |
| Servicios | `Postgres`, `api`, `dashboard` (proyecto `asistente`, environment `production`) | Un proyecto = tres servicios; la API y el dashboard se construyen desde sus Dockerfiles |
| CI/CD | **GitHub Actions** (`.github/workflows/ci.yml`) | `verify` → `deploy-railway` en cada push a `main` (condicionado a `DEPLOY_ENABLED=true`) o por disparo manual |
| Dominios | `app.wasistant.com` (dashboard) y `api.wasistant.com` (API/webhooks) | DNS en Spaceship; TLS gestionado por Railway. No tocar raíz, `www` ni MX |
| Base de datos | **Railway Postgres** (plantilla oficial, volumen persistente) | Red privada de Railway (`${{Postgres.DATABASE_URL}}`), migraciones Drizzle en pre-deploy de la API |
| LLM | API OpenAI-compatible externa (p. ej. NVIDIA NIM) | `LLM_MODE=live`, `LLM_ENDPOINT`, `LLM_MODEL` y `LLM_API_KEY` desde variables de Railway |
| Vercel / serverless | **Descartado** | La API es Fastify de larga vida (`queueMicrotask` tras el ACK, barrido cada 60 s, Postgres como cola, `pg_dump`/`pg_restore`); no cabe en funciones serverless sin re-arquitectura |
| Oracle Cloud Always Free | **Descartado** | Capacidad Ampere A1 no disponible en la región local; artefactos históricos archivados en `docs/archive/oracle/` (`docker-compose.prod.yml`, `Caddyfile`, `deploy-oracle.sh`), sin uso en CI ni en la operación |

### Arquitectura en Railway

```
Internet ──TLS──► app.wasistant.com ──► dashboard :3000 (Next.js)
                                             └── /api/backend/*, /api/session ──HTTPS──► api.wasistant.com
Meta ─────TLS──► api.wasistant.com/webhooks/whatsapp ──► api :3001 (Fastify) ──► Postgres :5432
                                                             (red privada de Railway, sin puerto público)
```

- `API_BASE_URL` del dashboard en producción es `https://api.wasistant.com`:
  los route handlers server-side (`/api/backend/*` y `/api/session`) llaman a
  la API por su dominio público. La API valida URLs al arrancar.
- El dashboard no necesita secretos de base de datos, Meta ni LLM.
- La API escucha en `API_PORT=3001`; Railway necesita además `PORT=3001`
  (dashboard: `PORT=3000`) para enrutar tráfico y ejecutar el healthcheck en el
  puerto correcto. Sin `PORT`, Railway prueba `:8080` y el deploy falla con
  `healthcheck failed: ... connect: connection refused`.
- El *pre-deploy command* de `api` aplica migraciones antes de arrancar la
  versión nueva; si falla, Railway aborta el deploy.
- El barrido de la API corre cada 60 s, así que el Postgres permanece activo;
  Railway Hobby no duerme los servicios con tráfico ni los limita como Free.

## 0. Antes de desplegar: compuertas en local

```bash
pnpm verify                         # gate completo: typecheck, lint, unit, integración, build, audit, secretos
pnpm eval:ai --dry-run              # wiring del gateway offline
pnpm audit:gate
pnpm secrets
```

`pnpm verify` requiere `pnpm db:up` (Postgres local en 55432); sin base falla
con instrucciones, y `SKIP_DB_TESTS=1 pnpm verify` corre todo menos la
integración (la reporta como *skipped*). En GitHub, el job `verify` corre los
mismos pasos contra su servicio Postgres. `pnpm ci:local` es un alias.

> **GitHub Actions y facturación.** El repo es **público**, así que Actions es
> gratuito y `verify` corre sin consumir minutos. Si lo vuelves privado, la
> cuenta debe tener el pago al día y límite de gasto suficiente; sin eso el
> run falla sin ejecutar pasos con *"recent account payments have failed or
> your spending limit needs to be increased"* (revisa **GitHub → Settings →
> Billing and plans → Spending limits**).

## 1. Configuración del repositorio en GitHub

Repo `jtanori/asistente` (público), rama `main`.

### Secrets (`Settings → Secrets and variables → Actions → Secrets`)

| Secret | Uso |
|---|---|
| `RAILWAY_TOKEN` | **Project Token** de Railway limitado al environment `production`; lo usa `railway up` en CI. Se crea en Railway → proyecto `asistente` → Settings → Tokens |

No guardes en GitHub credenciales de runtime (Meta, LLM, JWT, Postgres): esas
viven en las variables de los servicios de Railway.

```bash
gh secret set RAILWAY_TOKEN   # pega el Project Token cuando lo pida; no lo pases por argumento
```

### Variables (`Variables`)

| Variable | Valor | Efecto |
|---|---|---|
| `DEPLOY_ENABLED` | `false` al inicio; `true` cuando el environment `production` esté listo | Con `true`, cada push a `main` (tras `verify`) despliega `api` y `dashboard` en Railway. `false` = solo CI |
| `RAILWAY_PROJECT_ID` | ID del proyecto `asistente` (Railway → Project Settings) | Lo usa `deploy-railway` |
| `RAILWAY_ENVIRONMENT_ID` | ID del environment `production` | Lo usa `deploy-railway` |

```bash
gh variable set RAILWAY_PROJECT_ID --body "<project-id>"
gh variable set RAILWAY_ENVIRONMENT_ID --body "<environment-id>"
gh variable set DEPLOY_ENABLED --body false
```

- El job `deploy-railway` usa el *environment* `production` de GitHub: puedes
  exigir aprobación manual en **Settings → Environments → production**.
- El disparo manual `workflow_dispatch → target=railway` fuerza el despliegue
  aunque `DEPLOY_ENABLED=false`; `target=none` solo ejecuta `verify`.

## 2. Provisionar Railway Hobby

1. Crea la cuenta/workspace en Railway y activa el plan **Hobby**.
2. Crea el proyecto `asistente` con environment `production` (Railway crea un
   environment por defecto; renómbralo a `production` si hace falta).
3. **Postgres:** añade un servicio desde la plantilla *PostgreSQL* y deja su
   volumen persistente. Railway expone `DATABASE_URL` (red privada) y las
   variables `PG*`.
4. Crea dos servicios vacíos, sin conectar repositorio de GitHub:
   **`api`** y **`dashboard`**. El código los sube el CI con `railway up`.
5. En tu máquina, vincula el CLI al proyecto/environment para los comandos de
   este documento:

   ```bash
   railway login
   railway link --project <project-id> --environment <environment-id>
   railway status
   ```

   Usa siempre el proyecto/environment correctos si tienes varios vinculados
   (`--project`, `--environment`, `--service`).

### 2.1 Variables de `api`

Configúralas en Railway → servicio `api` → Variables (o con `railway variable
set`, ver §2.4). Valores actuales de producción:

| Variable | Valor / notas |
|---|---|
| `RAILWAY_DOCKERFILE_PATH` | `/apps/api/Dockerfile` |
| `NODE_ENV` | `production` |
| `SEED_ENV` | `production` (el seed demo se niega a correr) |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referencia de Railway; en shell entrecomíllala para que no la expanda tu shell) |
| `API_PORT` | `3001` (puerto donde escucha Fastify) |
| `PORT` | `3001` (**obligatorio** para el healthcheck y enrutamiento de Railway) |
| `API_BASE_URL` | `https://api.wasistant.com` |
| `DASHBOARD_URL` | `https://app.wasistant.com` |
| `WHATSAPP_API_VERSION` | `v21.0` |
| `LLM_MODE` | `live` (en producción el arranque falla si `LLM_API_KEY` está vacía o es placeholder) |
| `LLM_ENDPOINT` | endpoint OpenAI-compatible, p. ej. `https://integrate.api.nvidia.com/v1` |
| `LLM_MODEL` | modelo con salida estructurada (`json_schema` estricto) y temperatura; p. ej. `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` |
| `LLM_API_KEY` | credencial real del proveedor LLM |
| `LLM_CAPACITY_MAX_CONCURRENT` | opcional; default `8`. Capacidad LLM por proceso compartida entre live y preview |
| `LLM_CAPACITY_RESERVED_LIVE_SLOTS` | opcional; default `2`. Slots que preview nunca ocupa; debe ser menor que `LLM_CAPACITY_MAX_CONCURRENT` |
| `PREVIEW_LLM_MAX_CONCURRENT` | opcional; default `2`. Concurrencia máxima de preview |
| `PREVIEW_LLM_MAX_PER_MINUTE` | opcional; default `60`. Cupo global de preview por minuto; al agotarse responde 429 sin bloquear live |
| `JWT_SECRET` | secreto aleatorio ≥ 32 caracteres |
| `MAKE_WEBHOOK_SIGNING_SECRET` | secreto aleatorio ≥ 16 caracteres |
| `META_VERIFY_TOKEN` | token aleatorio que luego se pega en Meta |
| `META_APP_SECRET` | App Secret de Meta (credencial real) |
| `WHATSAPP_ACCESS_TOKEN` | token de acceso de WhatsApp Business (credencial real) |
| `SEED_WA_PHONE_NUMBER_ID` | opcional; solo para simulaciones |
| `MAKE_HANDOFF_WEBHOOK_URL` | opcional; URL del webhook de handoff de Make |

Configuración del servicio `api` (Settings → Deploy, o vía GraphQL):

- **Pre-deploy command:** `pnpm --filter @ab/database db:migrate`
- **Pre-deploy timeout:** `300` segundos
- **Healthcheck path:** `/health`
- **Healthcheck timeout:** `30` segundos

```bash
# Ejemplo con el CLI de Railway (IDs en Railway → Project Settings / servicio)
railway api 'mutation($serviceId:String!,$environmentId:String!,$input:ServiceInstanceUpdateInput!){ serviceInstanceUpdate(serviceId:$serviceId, environmentId:$environmentId, input:$input) }' \
  --variables '{"serviceId":"<api-service-id>","environmentId":"<environment-id>","input":{"preDeployCommand":["pnpm --filter @ab/database db:migrate"],"preDeployTimeoutSeconds":300,"healthcheckPath":"/health","healthcheckTimeout":30}}'
```

### 2.2 Variables de `dashboard`

| Variable | Valor / notas |
|---|---|
| `RAILWAY_DOCKERFILE_PATH` | `/apps/dashboard/Dockerfile` |
| `API_BASE_URL` | `https://api.wasistant.com` |
| `PORT` | `3000` (**obligatorio** para el healthcheck y enrutamiento de Railway) |
| `NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER` | Número público de la cuenta de demostración en dígitos internacionales (código de país, sin `+`). La landing lo lee por request; si falta o es inválido oculta los CTA de WhatsApp en lugar de mostrar un enlace muerto. |

Configuración del servicio `dashboard`:

- **Healthcheck path:** `/api/health`
- **Healthcheck timeout:** `30` segundos
- **Textos legales:** la imagen incluye `docs/security/public/` con
  `LEGAL_DOCS_DIR=/app/docs/security/public`. Las páginas legales leen el
  Markdown en cada request (`dynamic`); para actualizar texto sin rebuild,
  montar un volumen con `privacy-policy.md`, `terms.md` y `data-rights.md` en
  `/app/legal-docs` y definir `LEGAL_DOCS_DIR=/app/legal-docs`.

```bash
railway api 'mutation($serviceId:String!,$environmentId:String!,$input:ServiceInstanceUpdateInput!){ serviceInstanceUpdate(serviceId:$serviceId, environmentId:$environmentId, input:$input) }' \
  --variables '{"serviceId":"<dashboard-service-id>","environmentId":"<environment-id>","input":{"healthcheckPath":"/api/health","healthcheckTimeout":30}}'
```

### 2.3 Variables públicas (`railway variable set`)

```bash
railway variable set \
  RAILWAY_DOCKERFILE_PATH=/apps/api/Dockerfile \
  NODE_ENV=production \
  SEED_ENV=production \
  API_PORT=3001 \
  PORT=3001 \
  API_BASE_URL=https://api.wasistant.com \
  DASHBOARD_URL=https://app.wasistant.com \
  WHATSAPP_API_VERSION=v21.0 \
  LLM_MODE=live \
  LLM_ENDPOINT=https://integrate.api.nvidia.com/v1 \
  LLM_MODEL=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning \
  'DATABASE_URL=${{Postgres.DATABASE_URL}}' \
  --service api --skip-deploys

railway variable set \
  RAILWAY_DOCKERFILE_PATH=/apps/dashboard/Dockerfile \
  API_BASE_URL=https://api.wasistant.com \
  PORT=3000 \
  --service dashboard --skip-deploys
# Añade NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER con el número público de demostración
# (solo dígitos internacionales, sin +). No es un secreto, pero no lo pegues
# en tickets/chat si el equipo prefiere mantenerlo fuera de la documentación.
```

> `railway variable list` imprime los valores **resueltos**, incluidos secretos
> y la contraseña de Postgres. No lo ejecutes en pantallas compartidas ni
> pegues su salida en tickets/chat. Para verificar, filtra solo nombres o
> variables no secretas.

### 2.4 Secretos desde `.env.production` local

En tu máquina, `.env.production` (raíz del repo, `chmod 600`, ignorado por git)
es la fuente local de los valores para Railway. Usa valores directos
(`LLM_API_KEY=...`), sin el formato heredado `*_FILE`. `apps/api/src/env.ts`
valida el esquema al arrancar y rechaza placeholders en producción.

```bash
umask 077
cp .env.production.example .env.production
# edita .env.production y llena las credenciales reales; no lo commitees
chmod 600 .env.production
```

Genera los secretos aleatorios una vez y guárdalos directamente en el archivo
(sin imprimirlos):

```bash
# ejemplo con python para no depender de openssl en macOS
python3 - <<'PY'
import secrets
for key in ("JWT_SECRET", "MAKE_WEBHOOK_SIGNING_SECRET", "META_VERIFY_TOKEN"):
    print(f"{key}={secrets.token_hex(32)}")
PY
```

Pasa cada secreto a Railway por stdin, sin exponerlo en `argv` ni en el
historial:

```bash
set -a; . ./.env.production; set +a
for KEY in JWT_SECRET MAKE_WEBHOOK_SIGNING_SECRET META_VERIFY_TOKEN META_APP_SECRET WHATSAPP_ACCESS_TOKEN LLM_API_KEY; do
  VAL="${!KEY}"
  if [ -z "$VAL" ]; then echo "$KEY: vacío, omitido"; continue; fi
  printf '%s' "$VAL" | railway variable set "$KEY" --stdin --service api --skip-deploys
done
unset KEY VAL
```

- `META_APP_SECRET` y `WHATSAPP_ACCESS_TOKEN` son credenciales reales de Meta:
  no las generes; si faltan, la API no arranca (`Invalid environment`).
- `LLM_MODE=live` exige una `LLM_API_KEY` real y no placeholder; el proveedor
  debe soportar `response_format: json_schema` estricto y `temperature`.
- Para rotar un secreto: actualiza `.env.production`, repite el `printf ... |
  railway variable set` sin `--skip-deploys` (Railway redespliega el servicio)
  o usa `--skip-deploys` y luego `railway redeploy --service api -y`.

## 3. Dominios y DNS en Spaceship

Crea los dominios personalizados en Railway apuntando al puerto del servicio:

```bash
railway domain app.wasistant.com --service dashboard --port 3000 --json
railway domain api.wasistant.com --service api --port 3001 --json
```

Para consultar los registros exactos requeridos (CNAME y token de verificación):

```bash
railway domain status app.wasistant.com --service dashboard --json
railway domain status api.wasistant.com --service api --json
```

En **Spaceship → Domain Manager → wasistant.com → DNS → Advanced DNS**, agrega
(usa etiquetas relativas, sin repetir `wasistant.com`; TTL por defecto):

| Host (relativo) | Tipo | Valor | Servicio |
|---|---|---|---|
| `app` | `CNAME` | valor de `requiredValue` para `app.wasistant.com` (p. ej. `rsjjdv4i.up.railway.app`) | dashboard :3000 |
| `_railway-verify.app` | `TXT` | valor de `verification.token` para `app.wasistant.com` (`railway-verify=…`) | verificación dashboard |
| `api` | `CNAME` | valor de `requiredValue` para `api.wasistant.com` (p. ej. `vfbjttpt.up.railway.app`) | API :3001 |
| `_railway-verify.api` | `TXT` | valor de `verification.token` para `api.wasistant.com` (`railway-verify=…`) | verificación API |

- **No** modifiques los registros de la raíz (`@`), `www` ni los registros
  `MX`/correo.
- No actives proxys de terceros: los registros deben resolver directo a Railway
  (DNS-only).
- El CNAME de cada servicio y los tokens de verificación son valores públicos
  de DNS, pero `verification.token` puede cambiar si recreas el dominio: cópialos
  de `railway domain status`, no los inventes.
- Espera a que `railway domain status` muestre `verified: true` y el
  certificado activo; Railway emite TLS automáticamente tras la verificación.
  Mientras propaga el DNS puedes probar el dashboard por su dominio
  `*.up.railway.app` generado por Railway; la API puede no tener dominio
  `*.up.railway.app` si Railway falla al generarlo, así que su prueba pública
  usa `https://api.wasistant.com`.

Verificación:

```bash
curl -fsS https://api.wasistant.com/health        # {"ok":true}
curl -fsS https://api.wasistant.com/ready         # select 1 a Postgres
curl -fsS https://app.wasistant.com/api/health    # {"ok":true}
```

## 4. CI/CD: despliegue automático y manual

`.github/workflows/ci.yml`:

- `verify` corre en push, pull request y `workflow_dispatch`.
- `deploy-railway` corre tras `verify` cuando:
  - push a `main` **y** `vars.DEPLOY_ENABLED == 'true'`, o
  - `workflow_dispatch` con `inputs.target == 'railway'`.
- El job usa el environment `production`, instala `@railway/cli`, verifica que
  `RAILWAY_TOKEN` exista y ejecuta:

  ```bash
  railway up --project "$RAILWAY_PROJECT_ID" --environment "$RAILWAY_ENVIRONMENT_ID" --service api --ci
  railway up --project "$RAILWAY_PROJECT_ID" --environment "$RAILWAY_ENVIRONMENT_ID" --service dashboard --ci
  ```

- Railway construye cada servicio desde su Dockerfile (`linux/amd64`) usando
  `RAILWAY_DOCKERFILE_PATH`; no se publican imágenes en GHCR. En `api`, Railway
  ejecuta el pre-deploy `pnpm --filter @ab/database db:migrate` antes de exponer
  la réplica nueva.
- **Auto-deploy activado:** `DEPLOY_ENABLED=true` está configurado en GitHub
  Variables; cada push/merge a `main` que pase `verify` y `PR scope contract`
  despliega API y dashboard automáticamente. Para pausarlo:

  ```bash
  gh variable set DEPLOY_ENABLED --body false
  ```

- También se puede forzar un despliegue manual sin esperar un push:

  ```bash
  gh workflow run ci.yml -f target=railway
  # o localmente, con el proyecto vinculado:
  railway up --service api --project <project-id> --environment <environment-id> --ci
  railway up --service dashboard --project <project-id> --environment <environment-id> --ci
  ```

- Si un servicio no cambia, `railway up` igual construye y despliega una
  revisión nueva; usa `railway redeploy --service <svc> -y` si solo cambiaste
  variables/configuración y quieres reutilizar la imagen existente (por ejemplo,
  tras fijar `PORT`).

## 5. Primer despliegue y tenant real

1. Revisa que `verify` esté verde en GitHub.
2. Despliega primero `api` y luego `dashboard` (el job automático ya lo hace en
   ese orden). Confirma en Railway que ambos deployments terminan `SUCCESS` y
   que los healthchecks pasan (`/health` y `/api/health`).
3. Verifica logs:

   ```bash
   railway logs --service api --lines 100
   railway logs --service dashboard --lines 100
   railway deployment list --service api --json
   railway deployment list --service dashboard --json
   ```

4. Crea el tenant real (sin seed demo). El script es idempotente por
   `phone_number_id` y correo del owner; imprime la contraseña inicial del owner
   **una sola vez**:

   ```bash
   railway ssh --project <project-id> --environment <environment-id> --service api -- \
     pnpm bootstrap:tenant \
       --name "Nombre del negocio" \
       --phone-number-id <phone-number-id-de-meta> \
       --email dev@wasistant.com \
       --languages es,en \
       --timezone America/Hermosillo \
       --slug <slug>
   ```

   - Sustituye `<phone-number-id-de-meta>` por el `phone_number_id` real de tu
     app de WhatsApp (no el número visible).
   - `--knowledge <ruta.json>` es opcional: el archivo debe existir **dentro**
     del contenedor (la imagen no incluye un volumen de conocimiento por
     defecto). Si no lo pasas, captura el conocimiento aprobado después desde
     el dashboard o sube un volumen y vuelve a ejecutar/poblar.
   - `--handoff-url` es opcional si usas handoff de Make.
   - El owner debe cambiar la contraseña al primer login.

5. Abre `https://app.wasistant.com`, inicia sesión con `dev@wasistant.com` y
   cambia la contraseña.
6. **Meta / WhatsApp:** configura el webhook
   `https://api.wasistant.com/webhooks/whatsapp`, pega como *Verify Token* el
   valor de `META_VERIFY_TOKEN` (está en `.env.production` local, no lo pegues
   en chat/tickets) y suscribe el campo `messages`. El "Verify" de Meta debe
   responder 200; un mensaje real debe crear un `wamid.*` (no `wamid.SIM.*`).
7. **Evaluación real antes del piloto** (consume tokens del proveedor):

   ```bash
   railway ssh --project <project-id> --environment <environment-id> --service api -- \
     pnpm eval:ai --tenant <slug>
   ```

   Sale con código 1 ante cualquier mismatch o error. Debe verse que usa el
   gateway configurado (no `offline classifier`). Con el modelo de razonamiento
   actual cada llamada puede tardar ~7 s; el cliente corta a los 20 s y hace un
   reintento, así que vigila latencias si el modelo cambia. Para cambiar de
   modelo, actualiza `LLM_MODEL` (y `LLM_ENDPOINT`/`LLM_API_KEY` si aplica) en
   `api`, y vuelve a ejecutar `eval:ai`.

## 6. Secretos: dónde vive cada cosa

| Dónde | Qué |
|---|---|
| GitHub Secrets | `RAILWAY_TOKEN` (Project Token de Railway, solo despliegue) |
| GitHub Variables | `DEPLOY_ENABLED`, `RAILWAY_PROJECT_ID`, `RAILWAY_ENVIRONMENT_ID` |
| Local (tu máquina): `.env.production` | Fuente local `chmod 600`, ignorada por git: secretos y configuración para cargar en Railway. Nunca se sube al repo ni a la imagen |
| Railway: variables de `api` | `DATABASE_URL` (referencia a Postgres), `JWT_SECRET`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `MAKE_WEBHOOK_SIGNING_SECRET`, `LLM_API_KEY`, `LLM_*`, URLs y puertos |
| Railway: variables de `dashboard` | `RAILWAY_DOCKERFILE_PATH`, `API_BASE_URL`, `PORT` |
| Railway: `Postgres` | Credenciales gestionadas por la plataforma (`DATABASE_URL` en red privada) |
| Spaceship DNS | CNAME de tráfico y TXT de verificación; no contienen secretos de runtime |

Ningún secreto de runtime se commitea ni se guarda en GitHub. `.env`,
`.env.*` (salvo `.env.example` y `.env.production.example`), `secrets/`,
`backups/`, `logs/` y `.deploy-history` están en `.gitignore`.

Operación diaria, rollback, respaldos y rotación:
`docs/deployment/operations-runbook.md`.
