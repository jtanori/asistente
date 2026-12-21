# Despliegue a producción — Oracle Cloud Always Free (principal) y Railway Free (respaldo)

> **Estado:** guía operativa. La cuenta de Oracle, el dominio y los secretos los
> provisiona el operador; el repositorio ya incluye todo lo demás (imágenes,
> `docker-compose.prod.yml`, `Caddyfile`, workflow y script de despliegue).

## Decisión de arquitectura

| Pieza | Elección | Motivo |
|---|---|---|
| Host principal | **Oracle Cloud Always Free** — VM Ampere A1 **2 OCPU / 4 GB RAM**, ARM64, Ubuntu 24.04 | Único free tier que corre 24/7 el stack completo (Postgres + API + dashboard + Caddy), sin vencer, con 200 GB de disco y 10 TB/mes de egreso |
| Respaldo / demo | **Railway Free** | Sin tarjeta, pero con $5 de crédito/mes, 3 servicios máx., 0.5 GB RAM por servicio, duerme sin tráfico y sin cron → solo demo/emergencia |
| CI/CD | **GitHub Actions** (`.github/workflows/ci.yml`) | `verify` → imágenes `linux/arm64` a GHCR → SSH al host Oracle; Railway solo por `workflow_dispatch` |
| TLS / dominio | Caddy + `<ip-pública>.sslip.io` mientras no haya dominio | Certificado Let's Encrypt real sin comprar dominio; se cambia a dominio propio actualizando `DOMAIN` y `DASHBOARD_URL` |
| Vercel / serverless | **Descartado** | La API es Fastify de larga vida (`queueMicrotask` tras el ACK, barrido cada 60 s, Postgres como cola, `pg_dump`/`pg_restore`); no cabe en funciones serverless sin re-arquitectura |

Otras opciones descartadas como host gratuito: Render Free (Postgres vence a los
30 días y 750 h/mes no alcanzan para dos servicios siempre activos), Koyeb (sin
free para cuentas nuevas), Northflank Sandbox (2 servicios + 1 DB ≈ $28 > $20 de
crédito), Fly.io (requiere tarjeta y ~2 máquinas + DB superan los $5/mes), GCP
`e2-micro` (1 GB, IPv4 externa facturada), o máquina propia + Cloudflare
Tunnel (solo mientras la máquina esté encendida y con túnel estable).

### Arquitectura en el host Oracle

```
Internet ── 80/443 ──► Caddy (TLS, Let's Encrypt)
                         ├── /webhooks/*, /health, /ready ──► api:3001 (Fastify)
                         └── todo lo demás ───────────────► dashboard:3000 (Next.js)
                                                             └── /api/backend/*, /api/session ──► api:3001
api:3001 ──► postgres:5432 (red interna de Compose; Postgres NO se publica)
backups/ (volumen del host) ◄── pg_dump nocturno / pre-migración ── api
```

- `API_BASE_URL` es la URL **interna** `http://api:3001`: el dashboard llama a
  la API por la red de Compose. Si se pusiera la URL pública, `/api/backend/*`
  entraría de nuevo por Caddy y haría un bucle.
- La API y el dashboard corren como usuario `node` (uid `1000`); por eso
  `./backups` debe pertenecer a `1000:1000`.
- Los secretos viven **solo en el host** (`/opt/asistente/.env.production` +
  `secrets/*.txt`), nunca en GitHub. GitHub solo guarda credenciales de
  despliegue.

## 0. Antes de desplegar: compuertas en local

```bash
pnpm ci:local                       # typecheck, lint, unit, integración, build dashboard, audit, secretos
pnpm eval:ai --dry-run              # wiring del gateway offline
pnpm audit:gate
pnpm secrets
```

`pnpm ci:local` requiere `pnpm db:up` (Postgres local en 55432). En GitHub, el
job `verify` corre lo mismo contra su servicio Postgres.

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
| `SSH_HOST` | IP pública o DNS de la VM Oracle |
| `SSH_USER` | Usuario SSH de la VM (en Ubuntu de Oracle: `ubuntu`) |
| `SSH_PRIVATE_KEY` | Clave privada ed25519 **dedicada al despliegue** (sin passphrase para CI) |
| `SSH_KNOWN_HOSTS` | Salida de `ssh-keyscan -H <IP>` (verificada contra la consola de Oracle) |
| `RAILWAY_TOKEN` | Solo si se usa el respaldo Railway: *Project Token* del proyecto Railway |

### Variables (`Variables`)

| Variable | Valor | Efecto |
|---|---|---|
| `DEPLOY_ENABLED` | `false` al inicio; `true` cuando la VM ya está lista | Con `true`, cada push a `main` (tras `verify`) construye imágenes y despliega. `false` = solo CI |
| `RAILWAY_PROJECT_ID`, `RAILWAY_ENVIRONMENT_ID` | solo Railway | IDs para `railway up` del job manual |

- El job `deploy-oracle` usa el *environment* `production`: puedes exigir
  aprobación manual en **Settings → Environments → production**.
- El job manual `workflow_dispatch → target` permite `none` (solo verificar),
  `oracle` (forzar despliegue) o `railway` (respaldo).

## 2. Provisionar Oracle Cloud Always Free

1. Crea la cuenta en Oracle Cloud. La verificación pide tarjeta de
   crédito/débito (no prepago/virtual); no se cobra por recursos *Always Free*.
2. Elige la **región local (home region)** cerca de Sonora (p. ej. Querétaro o
   US West). **No se puede cambiar después**.
3. Crea una instancia **Ampere A1 (ARM64)**, Ubuntu 24.04:
   - **2 OCPU / 4 GB RAM** (la cuenta permite hasta 2 OCPU / 12 GB; 4 GB es
     suficiente y deja margen).
   - Volumen de arranque ~100 GB (límite total 200 GB).
   - Red: VCN con subred pública, **IPv4 pública** asignada.
   - Si responde *"out of host capacity"*, reintenta en otro *availability
     domain* o más tarde.
4. **Idle reclamation:** Oracle puede reclamar una VM Always Free si durante 7
   días tiene simultáneamente CPU p95 < 20 %, red < 20 % y memoria < 20 % (la
   regla de memoria aplica a A1). Con 4 GB asignados y ~1–1.5 GB en uso el
   umbral de memoria no se cumple; aun así mantén respaldos fuera del host.
5. Reglas de red (Security List / NSG de la VCN):
   - Entrada TCP `22` solo desde tu IP de administración.
   - Entrada TCP `80` y `443` desde `0.0.0.0/0`.
   - Salida por defecto (necesaria para Meta, Let's Encrypt, GHCR y tu proveedor
     LLM).
6. **Firewall del host (imágenes Ubuntu de Oracle):** por defecto iptables
   rechaza lo que no esté permitido. Revisa y agrega `ACCEPT` para 80/443 antes
   de la regla `REJECT` (el número de regla puede variar; verifica primero):

   ```bash
   sudo iptables -L INPUT -n --line-numbers
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   command -v netfilter-persistent || sudo apt-get install -y iptables-persistent
   sudo netfilter-persistent save
   ```

7. **Docker Engine + Compose v2** en la VM (ARM64):

   ```bash
   curl -fsSL https://get.docker.com | sudo sh     # script oficial de Docker; puedes revisarlo antes
   sudo usermod -aG docker ubuntu
   # cierra la sesión SSH y vuelve a entrar
   docker version && docker compose version
   ```

8. **Clave SSH de despliegue** (desde tu máquina, no reutilices tu clave
   personal):

   ```bash
   ssh-keygen -t ed25519 -C "asistente-deploy" -f ~/.ssh/asistente_deploy -N ""
   # agrega ~/.ssh/asistente_deploy.pub a ~/.ssh/authorized_keys de ubuntu en la VM
   ```

   Guarda `~/.ssh/asistente_deploy` en el secret `SSH_PRIVATE_KEY`. Obtén
   `SSH_KNOWN_HOSTS` con `ssh-keyscan -H <IP>` y compara la huella con la que
   muestra la consola de Oracle antes de guardarla. `SSH_HOST=<IP>`,
   `SSH_USER=ubuntu`.

## 3. Preparar el host `/opt/asistente`

Conéctate como `ubuntu` y crea la estructura:

```bash
sudo install -d -o ubuntu -g ubuntu -m 755 /opt/asistente /opt/asistente/scripts /opt/asistente/logs /opt/asistente/logs/caddy /opt/asistente/knowledge /opt/asistente/secrets
sudo install -d -o 1000 -g 1000 -m 750 /opt/asistente/backups
sudo chown -R ubuntu:ubuntu /opt/asistente
sudo chown -R 1000:1000 /opt/asistente/backups
chmod 700 /opt/asistente/secrets
cd /opt/asistente
```

`docker-compose.prod.yml`, `Caddyfile`, `scripts/deploy-oracle.sh` y
`.env.production.example` los sube el CI en cada despliegue. **No** subas
`.env.production` ni `secrets/`.

### 3.1 Configuración no secreta: `.env.production`

```bash
cd /opt/asistente
cp .env.production.example .env.production    # si aún no existe tras el primer upload
chmod 600 .env.production
nano .env.production
```

Valores a completar (el resto ya viene correcto):

| Variable | Valor |
|---|---|
| `DOMAIN` | `<ip-con-guiones>.sslip.io` (p. ej. `203-0-113-10.sslip.io`) |
| `DASHBOARD_URL` | `https://<mismo-host>` |
| `API_BASE_URL` | `http://api:3001` — **no cambiar a la URL pública** |
| `LLM_MODE` | `live` (en producción el arranque falla si la clave falta o es placeholder) |
| `LLM_ENDPOINT`, `LLM_MODEL` | endpoint OpenAI-compatible y modelo elegidos |
| `LLM_API_KEY_FILE` | `/run/secrets/llm_api_key` (ya presente) |
| `BACKUP_DIR` | `/backups` |
| `BACKUP_REMOTE_DIR` | opcional: ruta/volumen montado fuera del host |

### 3.2 Secretos en archivos (`secrets/*.txt`)

Genera los aleatorios directamente a archivo (sin imprimirlos) y captura los de
terceros con `read -s` (sin dejarlos en el historial):

```bash
cd /opt/asistente && umask 077
mkdir -p secrets && cd secrets

DB_PASS="$(openssl rand -hex 24)"
printf '%s' "$DB_PASS" > postgres_password.txt
printf 'postgresql://app_user:%s@postgres:5432/automation_prod' "$DB_PASS" > database_url.txt
unset DB_PASS

openssl rand -hex 48 > jwt_secret.txt                 # ≥ 32 caracteres
openssl rand -hex 32 > meta_verify_token.txt          # el mismo valor se pega en Meta
openssl rand -hex 32 > make_signing_secret.txt

read -rs -p 'META_APP_SECRET (Meta App Dashboard): ' V && printf '%s' "$V" > meta_app_secret.txt; unset V; echo
read -rs -p 'WHATSAPP_ACCESS_TOKEN (token permanente): ' V && printf '%s' "$V" > whatsapp_access_token.txt; unset V; echo
read -rs -p 'LLM_API_KEY (proveedor real): ' V && printf '%s' "$V" > llm_api_key.txt; unset V; echo

chmod 600 *.txt
ls -l
```

- `database_url.txt` usa el mismo `app_user` y contraseña que
  `postgres_password.txt`; la base `automation_prod` coincide con
  `POSTGRES_DB` del compose.
- `META_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN` y `LLM_API_KEY` son credenciales
  reales de los proveedores; no las generes con `openssl`.
- `LLM_MODE=live` rechaza claves vacías o con prefijo placeholder (`dev-`,
  `placeholder-`, `replace-me`, `changeme`, `choose-a-random`, `sk-dev-`).

### 3.3 Acceso a GHCR

El CI publica las imágenes con `GITHUB_TOKEN` (`packages: write`). Aunque el
repo es público, los paquetes de GHCR nacen privados por defecto; la VM
necesita permiso de lectura (o cambia cada paquete a público en GitHub →
Packages → Package settings). Crea un **PAT clásico** en GitHub con solo
`read:packages` y regístralo una vez en el host:

```bash
read -rs -p 'GHCR PAT (read:packages): ' GHCR_PAT
printf '%s' "$GHCR_PAT" | docker login ghcr.io -u <tu-usuario-github> --password-stdin
unset GHCR_PAT
```

### 3.4 Cron del host

Respaldos diarios, retención y copia fuera del host (el respaldo corre dentro de
la API porque es quien tiene `pg_dump`/`pg_restore` y los secretos):

```bash
crontab -e
# m h  dom mon dow   comando
0 3 * * *  cd /opt/asistente && docker compose -f docker-compose.prod.yml exec -T api pnpm backup:create >> logs/backup.log 2>&1
30 3 * * * cd /opt/asistente && docker compose -f docker-compose.prod.yml exec -T api pnpm retention:run >> logs/retention.log 2>&1
```

- `BACKUP_REMOTE_DIR` debe apuntar a un volumen/directorio realmente fuera del
  host (o configurar una copia periódica con `rclone`, etc.). Un dump que solo
  vive en esta VM no es un respaldo.
- El script de backup no poda dumps antiguos: borra manualmente los más viejos
  o rota por fecha para no llenar el disco.

## 4. Primer despliegue

1. Revisa que `verify` esté verde en GitHub (y resuelto el tema de billing).
2. En GitHub: **Actions → CI → Run workflow**, `target = oracle`. Esto ejecuta
   `verify → images → deploy-oracle`, aunque `DEPLOY_ENABLED` aún sea `false`.
3. Qué hace `deploy-oracle`:
   - Sube por `scp` `docker-compose.prod.yml`, `Caddyfile`,
     `.env.production.example` y `scripts/deploy-oracle.sh` a `/opt/asistente/`.
   - Por SSH ejecuta `scripts/deploy-oracle.sh <sha>`:
     - preflight de archivos y secretos,
     - `docker compose pull api dashboard` (imágenes `linux/arm64` con tag
       `<sha>` desde GHCR),
     - backup pre-migración (solo si la API ya estaba corriendo),
     - `pnpm --filter @ab/database db:migrate` dentro de la imagen nueva,
     - `docker compose up -d --remove-orphans`,
     - espera `healthy` en `ab-api` y `ab-dashboard` (hasta 150 s; si falla,
       imprime logs y el comando de rollback),
     - registra la fecha y el tag en `/opt/asistente/.deploy-history`.
4. Cuando el primer despliegue funcione, pon la variable `DEPLOY_ENABLED=true`
   para que cada push a `main` despliegue automáticamente tras `verify`.

### 4.1 Crear el tenant real (sin seed demo)

`SEED_ENV=production` hace que `pnpm db:seed` se niegue a crear el tenant demo.
El tenant real se crea con `bootstrap:tenant`; guarda el JSON de conocimiento en
`/opt/asistente/knowledge/faq.json` (se monta como `/knowledge:ro`):

```bash
cd /opt/asistente
docker compose -f docker-compose.prod.yml exec -T api pnpm bootstrap:tenant \
  --name "Nombre del negocio" \
  --phone-number-id 17841401234567890 \
  --email owner@negocio.mx \
  --languages es,en \
  --knowledge /knowledge/faq.json
```

Imprime la contraseña inicial del owner **una sola vez**; el owner debe
cambiarla al primer login. Si no hay conocimiento todavía, omite `--knowledge`.
El script es idempotente por `phone_number_id` y correo.

### 4.2 Verificación posterior

```bash
curl -fsS https://<host>/health          # {"ok":true}   (Caddy → API)
curl -fsS https://<host>/ready           # select 1       (Caddy → API)
curl -fsS https://<host>/api/health      # {"ok":true}   (Caddy → dashboard)

ssh -i ~/.ssh/asistente_deploy ubuntu@<IP> \
  'cd /opt/asistente && docker compose -f docker-compose.prod.yml ps'

ssh -i ~/.ssh/asistente_deploy ubuntu@<IP> \
  'cd /opt/asistente && docker compose -f docker-compose.prod.yml logs --tail=80 api'
```

- Abre `https://<host>` e inicia sesión con el owner; cambia la contraseña.
- **Meta:** configura el webhook `https://<host>/webhooks/whatsapp`, pega como
  *Verify Token* el contenido de `secrets/meta_verify_token.txt` y suscribe el
  campo `messages`. El "Verify" de Meta debe responder 200; un mensaje real debe
  crear un `wamid.*` (no `wamid.SIM.*`).
- **Evaluación real antes del piloto** (consume tokens del proveedor):

  ```bash
  cd /opt/asistente
  docker compose -f docker-compose.prod.yml exec -T api pnpm eval:ai --tenant <slug>
  ```

  Sale con código 1 ante cualquier mismatch o error. Si el modo efectivo fuera
  offline, se niega a correr.

### 4.3 Cambiar a un dominio propio

Cuando compres el dominio: crea un registro `A` apuntando a la IP de la VM,
edita `DOMAIN` y `DASHBOARD_URL` en `.env.production`, y recrea Caddy y la API
(CORS usa `DASHBOARD_URL`):

```bash
cd /opt/asistente
docker compose -f docker-compose.prod.yml up -d --force-recreate caddy api
```

Caddy obtiene el certificado automáticamente. Actualiza la URL del webhook en
Meta. (Antes del dominio, `<ip>.sslip.io` con guiones funciona igual.)

## 5. Respaldo: Railway Free (solo demo / contingencia)

Railway **no** es apto para el piloto con clientes reales: su plan Free tiene
$5 de crédito mensual, 3 servicios como máximo, 0.5 GB RAM / 1 vCPU por
servicio, 0.5 GB de volumen, sin cron, sin dominio propio para contenedores y
duerme los servicios tras 5–10 min sin tráfico. El barrido de la API cada 60 s
mantiene `api` despierta y consume el crédito; además el cold start puede hacer
que Meta corte el webhook. Úsalo para una demo o mientras Oracle no esté
disponible, nunca como producción principal.

### 5.1 Provisionar Railway (una vez)

1. Crea cuenta y un proyecto `asistente` (1 proyecto = 3 servicios):
   `Postgres`, `api` y `dashboard` (servicios vacíos; el código lo sube el CI).
2. **Postgres:** añade el servicio desde el catálogo; usa su `DATABASE_URL`
   (referencia `${{Postgres.DATABASE_URL}}`).
3. **`api`**:
   - Variable `RAILWAY_DOCKERFILE_PATH=/apps/api/Dockerfile`.
   - Variables de runtime:
     `DATABASE_URL=${{Postgres.DATABASE_URL}}`,
     `JWT_SECRET`, `META_APP_SECRET`, `META_VERIFY_TOKEN`,
     `WHATSAPP_ACCESS_TOKEN`, `MAKE_WEBHOOK_SIGNING_SECRET`,
     `LLM_MODE=live`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_ENDPOINT`,
     `API_PORT=3001`, `DASHBOARD_URL=https://<dominio-del-dashboard>`,
     `API_BASE_URL=http://api.railway.internal:3001`.
   - *Pre-deploy command:* `pnpm --filter @ab/database db:migrate`.
   - Red pública: genera dominio `*.up.railway.app` con puerto objetivo `3001`.
4. **`dashboard`**:
   - Variable `RAILWAY_DOCKERFILE_PATH=/apps/dashboard/Dockerfile`.
   - `API_BASE_URL=http://api.railway.internal:3001` (red privada de Railway;
     el dashboard server-side es quien llama a la API).
   - Red pública: dominio `*.up.railway.app` con puerto objetivo `3000`.
   - No necesita secretos de DB, Meta ni LLM.
5. El dominio del dashboard solo se conoce tras el primer deploy: crea primero
   el servicio, genera su dominio, y carga `DASHBOARD_URL` en `api`. La API
   valida URLs al arrancar.

### 5.2 Desplegar con CI

- Guarda el *Project Token* de Railway en el secret `RAILWAY_TOKEN` y los IDs en
  las variables `RAILWAY_PROJECT_ID` y `RAILWAY_ENVIRONMENT_ID`.
- **Actions → CI → Run workflow → target = railway**. El job `deploy-railway`
  corre `railway up --project … --environment … --service api --ci` y luego lo
  mismo para `dashboard`; Railway construye cada Dockerfile en `linux/amd64`
  (no usa las imágenes de GHCR).
- Si el CLI falla con `Not signed in` usando `RAILWAY_TOKEN` (regresión conocida
  de `@railway/cli` 5.3.0), fija la versión en el workflow:
  `npm install --global @railway/cli@5.2.0`.

### 5.3 Limitaciones operativas en Railway Free

- **Sin cron:** `backup:create` y `retention:run` deben ejecutarse manualmente
  (p. ej. con `railway ssh --service api` o `railway run`) y el dump descargarse
  fuera de Railway; no hay respaldo automático.
- **Sin dominio propio en contenedores:** usa `*.up.railway.app`.
- Al agotar el crédito o dormir el servicio, el webhook y el barrido se
  detienen; al volver a Oracle, desactiva/elimina los servicios Railway para no
  consumir crédito.
- El respaldo no se actualiza automáticamente con cada push a `main`; se
  despliega a mano con `workflow_dispatch → railway`.

## 6. Secretos: dónde vive cada cosa

| Dónde | Qué |
|---|---|
| GitHub Secrets | `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, `RAILWAY_TOKEN` (solo despliegue) |
| GitHub Variables | `DEPLOY_ENABLED`, `RAILWAY_PROJECT_ID`, `RAILWAY_ENVIRONMENT_ID` |
| GitHub Actions `GITHUB_TOKEN` | push a GHCR (`packages: write`); no es un secreto de runtime |
| Host Oracle: `/opt/asistente/.env.production` | no secretos: `DOMAIN`, `DASHBOARD_URL`, `API_BASE_URL`, `LLM_MODE`, `LLM_MODEL`, `LLM_ENDPOINT`, `*_FILE`, `BACKUP_DIR` |
| Host Oracle: `/opt/asistente/secrets/*.txt` | `postgres_password`, `database_url`, `jwt_secret`, `meta_app_secret`, `meta_verify_token`, `whatsapp_access_token`, `make_signing_secret`, `llm_api_key` |
| Host Oracle: `~/.docker/config.json` | login GHCR con PAT `read:packages` |
| Railway: variables del servicio | mismas credenciales de runtime de la API (`DATABASE_URL` gestionada por Railway) |

Ningún secreto de runtime se commitea ni se guarda en GitHub. `.env`,
`.env.*` (salvo `.env.example` y `.env.production.example`), `secrets/`,
`backups/`, `logs/` y `.deploy-history` están en `.gitignore`.

Operación diaria, rollback y rotación: `docs/deployment/operations-runbook.md`.
