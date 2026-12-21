# Runbook de operaciones — Asistente Bilingüe

Aplica al host de producción **Oracle Cloud Always Free** (`/opt/asistente`,
Docker Compose + Caddy). El respaldo Railway Free está al final. La provisión
inicial está en `docs/deployment/production-deployment.md`.

## 1. Mapa del host

```
/opt/asistente/
├── docker-compose.prod.yml     # lo actualiza el CI por scp
├── Caddyfile                   # lo actualiza el CI por scp
├── .env.production.example     # plantilla (referencia)
├── .env.production             # config del host (chmod 600; no versionado)
├── scripts/deploy-oracle.sh    # lo actualiza el CI por scp
├── secrets/*.txt               # 8 secretos (chmod 600; solo host)
├── backups/                    # dumps de pg_dump (uid 1000; volumen del host)
├── knowledge/                  # JSON de conocimiento (montado ro: /knowledge)
├── logs/caddy/                 # logs de acceso de Caddy
└── .deploy-history             # timestamp + tag de cada deploy exitoso
```

Contenedores: `ab-postgres-prod` (Postgres 16, sin puerto público),
`ab-api` (Fastify :3001), `ab-dashboard` (Next.js :3000), `ab-caddy` (80/443).

Atajo para todas las órdenes de este documento:

```bash
ssh -i ~/.ssh/asistente_deploy ubuntu@<IP>
cd /opt/asistente
alias dc='docker compose -f docker-compose.prod.yml'
```

## 2. Despliegue

### Automático

Un push a `main` dispara `CI` en GitHub:

1. `verify` — typecheck, lint, tests unitarios e integración, build del
   dashboard, audit gate y escaneo de secretos.
2. `images` — construye `ghcr.io/jtanori/asistente/api:<sha>` y
   `.../dashboard:<sha>` (+ `:latest`) para `linux/arm64` y los publica en GHCR.
   Solo corre si `DEPLOY_ENABLED=true` o si el disparo manual pide `oracle`.
3. `deploy-oracle` — sube por `scp` compose/Caddyfile/plantilla/script y
   ejecuta `scripts/deploy-oracle.sh <sha>` por SSH.

El script:

- valida archivos y secretos, hace `pull` de las imágenes del tag,
- toma un backup pre-migración si la API está corriendo,
- aplica migraciones con la imagen nueva (`pnpm --filter @ab/database db:migrate`),
- recrea los servicios (`up -d --remove-orphans`),
- espera `healthy` en `ab-api` y `ab-dashboard` (150 s máx.),
- registra `fecha tag` en `.deploy-history` y muestra el comando de rollback.

### Manual

- **Forzar despliegue:** GitHub → Actions → CI → *Run workflow* →
  `target=oracle`. Corre `verify → images → deploy-oracle` con el SHA de `main`.
- **Desde el host** (solo si las imágenes del tag ya existen en GHCR):

  ```bash
  cd /opt/asistente
  bash scripts/deploy-oracle.sh <sha>
  ```

- **Pausar despliegues automáticos:** variable `DEPLOY_ENABLED=false`.
- **Ver estado:** `dc ps`, `dc logs --tail=100 api`, `tail -n 5 .deploy-history`.
- Si cambias una configuración que no está en el repo (`.env.production` o un
  secreto), recrea el servicio afectado:

  ```bash
  dc up -d --force-recreate api        # o caddy / dashboard / postgres
  ```

## 3. Rollback

Cada imagen se etiqueta con el SHA de git y permanece en GHCR; el host solo
necesita redesplegar el tag anterior.

```bash
cd /opt/asistente
tail -n 5 .deploy-history                 # el último renglón es el deploy actual
docker inspect -f '{{.Config.Image}}' ab-api   # imagen que corre ahora
bash scripts/deploy-oracle.sh <tag-anterior>
```

- El script vuelve a hacer backup pre-migración, aplica migraciones (idempotentes
  si el esquema ya está al día) y espera health checks.
- **Advertencia:** Drizzle no revierte migraciones. El rollback de código es
  seguro si la migración nueva es compatible hacia atrás; si una release
  incluyó una migración destructiva, restaura la base desde el backup previo
  (sección 4.3) en lugar de solo cambiar el tag.
- Si el deploy nuevo deja la API en crash-loop, el script reporta health check
  fallido con logs y el comando exacto para volver al tag anterior.

## 4. Respaldos, retención y restauración

### 4.1 Backup

- Cron del host (instalado en la guía de despliegue):

  ```cron
  0 3 * * *  cd /opt/asistente && docker compose -f docker-compose.prod.yml exec -T api pnpm backup:create >> logs/backup.log 2>&1
  30 3 * * * cd /opt/asistente && docker compose -f docker-compose.prod.yml exec -T api pnpm retention:run >> logs/retention.log 2>&1
  ```

- Manual: `dc exec -T api pnpm backup:create` → `/opt/asistente/backups/automation-<timestamp>.dump`
  (dentro del contenedor es `/backups/...`).
- Copia fuera del host: configura `BACKUP_REMOTE_DIR` en `.env.production`
  apuntando a un volumen/directorio realmente externo (NFS, disco montado,
  sincronización). Si no está configurado, el script imprime el `cp` manual.
- Revisa `logs/backup.log` y `ls -lh backups/`; el script no rota dumps viejos,
  bórralos cuando ya estén copiados fuera del host.
- RPO del piloto: 24 h; RTO: ~5 min.

### 4.2 Simulacro de restore (mensual y antes del piloto)

Restaura en una base temporal, sin tocar producción, y compara conteos:

```bash
cd /opt/asistente
dc exec -T postgres createdb -U app_user automation_restore
dc run --rm --no-deps api sh -lc '
  TARGET_URL="$(sed "s#/automation_prod#/automation_restore#" /run/secrets/database_url)"
  pnpm --filter @ab/api exec tsx scripts/restore.ts /backups/<dump> "$TARGET_URL"
'
dc exec -T postgres dropdb -U app_user automation_restore
```

Debe terminar con `[restore] PASS — all row counts match` (compara
`tenants, users, contacts, conversations, messages, leads, knowledge_items,
config_versions, tenant_channels`). Toma el dump justo antes del simulacro:
si hubo escrituras posteriores al dump, los conteos pueden diferir y el script
fallará aunque el restore sea válido. Registra la fecha y el resultado.

### 4.3 Recuperación ante desastre (base de producción)

Procedimiento destructivo: úsalo solo si la base está perdida/corrupta. Haz una
copia del volumen o un dump del estado actual antes si es posible.

```bash
cd /opt/asistente
dc stop api dashboard
dc exec -T postgres dropdb -U app_user --if-exists automation_prod
dc exec -T postgres createdb -U app_user automation_prod
dc run --rm --no-deps api sh -lc '
  TARGET_URL="$(cat /run/secrets/database_url)"
  pg_restore --no-owner --clean --if-exists --exit-on-error --dbname="$TARGET_URL" /backups/<dump>
'
dc up -d api dashboard
curl -fsS https://<host>/ready
```

`restore.ts` no se usa aquí porque compara contra `DATABASE_URL` (la propia base
afectada). Tras arrancar, verifica `/ready`, login del dashboard y conteos con
`docker compose -f docker-compose.prod.yml exec -T postgres psql -U app_user -d automation_prod`
(ver `docs/operations/useful-queries.md`). Si se perdió el host completo (por
ejemplo reclamación de Oracle), reprovisiona una VM según la guía de despliegue,
restaura el último dump copiado fuera del host y actualiza el webhook de Meta
si cambió el hostname (`sslip.io` depende de la IP).

### 4.4 Retención

- `dc exec -T api pnpm retention:run` (cron 03:30). Borra `messages` y `events`
  anteriores a `retentionDays` (mín. 7) por tenant, escribe `retention.run` en
  `audit_logs`. Nunca borra `leads`, `knowledge_items`, `config_versions`.
- Es seguro ejecutarlo manualmente; usa un advisory lock para evitar carreras.

## 5. Rotación de secretos y cambios de configuración

Regla general: escribe el archivo en el host con `umask 077` y `chmod 600`,
nunca en Git ni en el historial de shell, y recrea el servicio que lo lee al
arrancar (`dc up -d --force-recreate <servicio>`).

| Secreto / config | Archivo | Recrear | Notas |
|---|---|---|---|
| `LLM_API_KEY` | `secrets/llm_api_key.txt` | `api` | Si `LLM_MODE=live` y la clave es inválida/placeholder, la API no arranca (falla rápido). Verifica logs y `pnpm eval:ai` |
| `LLM_ENDPOINT`, `LLM_MODEL`, `LLM_MODE` | `.env.production` | `api` | Mantén `LLM_MODE=live` en producción |
| `META_APP_SECRET` | `secrets/meta_app_secret.txt` | `api` | Debe coincidir con Meta App Dashboard; si cambia, actualiza ambos |
| `META_VERIFY_TOKEN` | `secrets/meta_verify_token.txt` | `api` | Actualiza también el webhook en Meta |
| `WHATSAPP_ACCESS_TOKEN` | `secrets/whatsapp_access_token.txt` | `api` | Token permanente/vigente de Meta |
| `MAKE_WEBHOOK_SIGNING_SECRET` | `secrets/make_signing_secret.txt` | `api` | Actualiza la firma en el escenario de Make |
| `JWT_SECRET` | `secrets/jwt_secret.txt` | `api` | Invalida todas las sesiones activas; los usuarios vuelven a iniciar sesión |
| `DASHBOARD_URL`, `DOMAIN` | `.env.production` | `caddy` y `api` | CORS y URLs de notificación; actualiza el webhook de Meta si cambia el dominio |
| `API_BASE_URL` | `.env.production` | `dashboard` | Debe ser `http://api:3001` en el host Oracle |
| `postgres_password` / `database_url` | `secrets/postgres_password.txt`, `secrets/database_url.txt` | `api`, `dashboard` | Ver abajo |
| Clave SSH de despliegue | secreto `SSH_PRIVATE_KEY` en GitHub | — | Agrega la nueva pública a `~/.ssh/authorized_keys`, prueba y retira la vieja |
| PAT de GHCR en el host | `~/.docker/config.json` | — | Regenera un PAT `read:packages`, repite `docker login` y elimina el anterior |

Captura de tokens sin exponerlos:

```bash
cd /opt/asistente/secrets && umask 077
read -rs -p 'Nuevo valor: ' VALUE && printf '%s' "$VALUE" > <archivo>.txt; unset VALUE; echo
cd /opt/asistente && dc up -d --force-recreate api
```

### Rotar la contraseña de Postgres

`POSTGRES_PASSWORD_FILE` solo se usa al inicializar el volumen; para cambiarla
hay que alterar el rol en la base **y** actualizar los dos archivos:

```bash
cd /opt/asistente
dc exec postgres psql -U app_user -d automation_prod
# dentro de psql:  \password app_user   (pide la nueva dos veces, no queda en historial)
# \q

cd /opt/asistente/secrets && umask 077
read -rs -p 'Nueva contraseña DB (hex o URL-safe): ' DB_PASS
printf '%s' "$DB_PASS" > postgres_password.txt
printf 'postgresql://app_user:%s@postgres:5432/automation_prod' "$DB_PASS" > database_url.txt
unset DB_PASS
cd /opt/asistente && dc up -d --force-recreate api dashboard
```

Usa una contraseña URL-safe (por ejemplo `openssl rand -hex 24`); si contiene
caracteres especiales, codifícala en `database_url.txt`.

### Comprobar el modo LLM

```bash
dc logs --tail=100 api | grep -E 'configured LLM gateway|offline classifier|Ignoring legacy|LLM_MODE=live'
dc exec -T api pnpm eval:ai --tenant <slug>     # 15 preguntas reales; exit 1 si algo no cuadra
```

En producción debe verse `using the configured LLM gateway`; si aparece
`offline classifier` con `LLM_MODE=live`, la API no habría arrancado (revisa
`dc ps` y logs). Nunca uses `LLM_MODE=offline` en el host de clientes.

## 6. Salud, monitoreo y mantenimiento

```bash
cd /opt/asistente
dc ps                                  # HEALTH de ab-api / ab-dashboard / ab-postgres-prod
curl -fsS https://<host>/health        # API vía Caddy
curl -fsS https://<host>/ready         # API + select 1 a Postgres
curl -fsS https://<host>/api/health    # dashboard
dc logs --tail=100 api | grep '\[ALERT\]'
docker stats --no-stream
df -h / && docker system df
```

- Alertas en logs: `[ALERT] reply.failed: classification failed`,
  `[ALERT] reply.failed: reply generation failed`, `[ALERT] sweeper failed`,
  `[ALERT]` de envío/notificación. Revisa `messages`/`events` con las consultas
  de `docs/operations/useful-queries.md`.
- Cada deploy deja imágenes viejas en el host; tras confirmar que el nuevo
  funciona: `docker image prune -af` (las imágenes en uso no se borran; GHCR
  conserva los tags para rollback).
- Revisa semanalmente `logs/backup.log`, `logs/retention.log`, espacio en disco
  y la fecha del último simulacro de restore.
- Actualizaciones del sistema: `sudo apt update && sudo apt upgrade -y` en una
  ventana de mantenimiento; `dc pull` solo ocurre en despliegues.

## 7. Incidentes comunes

| Síntoma | Diagnóstico / acción |
|---|---|
| GitHub Actions no arranca ningún paso | Billing / Spending limit de GitHub; revisa **Settings → Billing and plans** |
| Push a `main` no despliega | ¿`DEPLOY_ENABLED=true`? ¿`verify` verde? ¿environment `production` esperando aprobación? |
| `deploy-oracle` falla en `pull` | Imágenes privadas: renueva login GHCR en la VM (PAT `read:packages`) y reintenta |
| Deploy falla health check de `api` | `dc logs --tail=150 api`. Causas típicas: `LLM_MODE=live` con clave placeholder, Postgres no sano, secreto faltante, migración incompatible. Corrige y recrea o haz rollback al tag anterior |
| Dashboard muestra "No se pudo conectar con el servidor" (503 `upstream_unavailable`) | La API no responde o `API_BASE_URL` del dashboard no es `http://api:3001`; `dc ps`, `curl localhost` no aplica (usa `dc exec -T dashboard wget -qO- http://api:3001/health`) |
| `curl /health` falla o certificado inválido | Revisa DNS (`<ip>.sslip.io` debe resolver a la IP), puertos 80/443 en Security List **y** iptables del host, y `dc logs caddy` |
| Webhook responde 403 | `META_APP_SECRET` no coincide con Meta o el payload no está firmado con ese secreto; verifica el archivo y recrea `api` |
| Handshake de Meta falla | `META_VERIFY_TOKEN` en Meta distinto al archivo; recrea `api` |
| Mensajes `failed` / `reply.failed` | `dc logs api | grep '\[ALERT\]'`; revisa `messages.status/error` y `events`; si es proveedor LLM, valida que soporte `json_schema` estricto y temperature 0/0.3; si es WhatsApp, token vencido o ventana de 24 h (`409 outside_service_window`) |
| API en `offline classifier` en producción | No debería ocurrir con `LLM_MODE=live`; revisa `.env.production` y la clave; corrige y recrea `api` |
| Disco lleno | `docker system df`; rota/borra dumps antiguos ya copiados fuera, `docker image prune -af`, comprime/rota `logs/caddy`; amplía el volumen de arranque (hasta 200 GB) si hace falta |
| VM Oracle reclamada o perdida | Reprovisiona (misma guía), restaura el último dump off-host (4.3), recrea el tenant con `bootstrap:tenant` si hiciera falta y actualiza el webhook de Meta con el nuevo host/IP |
| Crédito Railway agotado / servicios dormidos | Esperado en Free; usa Oracle como principal. Al volver a Oracle, elimina o detén los servicios Railway |

## 8. Respaldo Railway Free (operación mínima)

- Configuración y limitaciones: `docs/deployment/production-deployment.md` §5.
- Despliegue manual: Actions → CI → *Run workflow* → `target=railway` (corre
  `verify` y luego `railway up` para `api` y `dashboard`).
- Railway construye sus propias imágenes `linux/amd64` desde los Dockerfiles;
  no usa GHCR. El *pre-deploy command* de `api` aplica migraciones.
- **Sin cron en Free:** ejecuta `backup:create` y `retention:run` a mano desde
  Railway (`railway ssh --service api`, luego `pnpm backup:create` /
  `pnpm retention:run`) y descarga el dump fuera de Railway. Los respaldos
  automáticos solo existen en Oracle.
- Si aparece `Not signed in` con `RAILWAY_TOKEN`, fija `@railway/cli@5.2.0` en
  el workflow (regresión conocida de 5.3.0) o actualiza cuando Railway lo corrija.
- Railway Free no tiene dominio propio para contenedores: usa los dominios
  `*.up.railway.app` y actualiza el webhook de Meta al cambiar de host.

## 9. Referencias

- `docs/deployment/production-deployment.md` — provisión, secretos, dominio, Railway.
- `docs/deployment/local-setup.md` — entorno local y troubleshooting.
- `docs/operations/backup-restore.md` — detalles de backup/restore.
- `docs/operations/useful-queries.md` — SQL de auditoría y diagnóstico.
- `docs/security/privacy.md`, `docs/security/data-inventory.md` — datos y retención.
