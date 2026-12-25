# Runbook de operaciones — Asistente Bilingüe

Aplica a producción en **Railway Hobby**: proyecto `asistente`, environment
`production`, servicios `Postgres`, `api` y `dashboard`, dominios
`app.wasistant.com` (dashboard) y `api.wasistant.com` (API/webhooks). La
provisión inicial está en `docs/deployment/production-deployment.md`.

> Los artefactos históricos de Oracle están archivados en
> `docs/archive/oracle/` (`docker-compose.prod.yml`, `Caddyfile`,
> `deploy-oracle.sh`); no forman parte del CI ni de la operación actual, que
> usan Railway.

## 1. Mapa de servicios

| Servicio | Origen | Puerto | Healthcheck | Dominio |
|---|---|---|---|---|
| `Postgres` | Plantilla PostgreSQL de Railway, volumen persistente | `5432` (solo red privada) | gestionado por Railway | — |
| `api` | Dockerfile `apps/api/Dockerfile` | `3001` (`API_PORT=3001`, `PORT=3001`) | `GET /health` (timeout 30 s) | `api.wasistant.com` → 3001 |
| `dashboard` | Dockerfile `apps/dashboard/Dockerfile` | `3000` (`PORT=3000`) | `GET /api/health` (timeout 30 s) | `app.wasistant.com` → 3000 |

- `api` ejecuta el pre-deploy `pnpm --filter @ab/database db:migrate`
  (timeout 300 s) antes de arrancar la revisión nueva.
- `dashboard` llama a la API server-side usando `API_BASE_URL`
  (`https://api.wasistant.com`); no tiene secretos de DB, Meta ni LLM.
- La API corre el barrido de la cola cada 60 s (`setInterval(sweep, 60_000)`),
  por lo que el Postgres permanece activo.
- **Los puertos `PORT` deben estar definidos en ambos servicios** para que
  Railway enrute y ejecute el healthcheck en 3000/3001; si faltan, Railway
  prueba `:8080` y el deploy falla con `connection refused`.

En tu máquina, vinculación local y comandos base:

```bash
railway login
railway link --project <project-id> --environment <environment-id>
railway status
railway deployment list --service api --json | jq -r '.[0:5][] | "\(.id) \(.status) \(.createdAt)"'
```

`.env.production` en la raíz del repo (ignorado por git, `chmod 600`) es la
fuente local de valores para cargar en Railway. **Nunca** lo commitees.

## 2. Despliegue

### Automático

Un push a `main` dispara `CI` en GitHub (`.github/workflows/ci.yml`):

1. `verify` — typecheck, lint, tests unitarios e integración, build del
   dashboard, audit gate y escaneo de secretos.
2. `deploy-railway` — corre tras `verify` **solo** si
   `vars.DEPLOY_ENABLED == 'true'` (o si un `workflow_dispatch` pide
   `target=railway`). Usa el environment `production`, exige el secret
   `RAILWAY_TOKEN` (Project Token) y ejecuta, en orden:

   ```bash
   railway up --project "$RAILWAY_PROJECT_ID" --environment "$RAILWAY_ENVIRONMENT_ID" --service api --ci
   railway up --project "$RAILWAY_PROJECT_ID" --environment "$RAILWAY_ENVIRONMENT_ID" --service dashboard --ci
   ```

Railway construye cada servicio desde su Dockerfile (`linux/amd64`), aplica la
migración pre-deploy en `api` y espera el healthcheck. Si el pre-deploy o el
healthcheck fallan, el deployment queda `FAILED` y la revisión anterior sigue
sirviendo (hasta donde Railway mantenga el rollback de plataforma).

### Manual

- **Forzar despliegue:** GitHub → Actions → CI → *Run workflow* →
  `target=railway`. Corre `verify → deploy-railway` con el SHA de `main`.
- **Pausar despliegues automáticos:** `gh variable set DEPLOY_ENABLED --body false`.
- **Redesplegar la última revisión sin reconstruir** (útil tras cambiar
  variables, configuración del servicio o fijar `PORT`):

  ```bash
  railway redeploy --service api -y
  railway redeploy --service dashboard -y
  ```

- **Desplegar desde tu checkout local** (sube el árbol de trabajo actual):

  ```bash
  railway up --service api --project <project-id> --environment <environment-id> --ci
  railway up --service dashboard --project <project-id> --environment <environment-id> --ci
  ```

- **Ver estado y logs:**

  ```bash
  railway logs --service api --lines 100
  railway logs --service dashboard --lines 100
  railway logs --service api --deployment <deployment-id>
  railway deployment list --service api --json | jq -r '.[0:5][] | "\(.id) \(.status) \(.createdAt)"'
  ```

- **Ver variables:** evita `railway variable list` sin filtrar porque imprime
  valores resueltos (incluidos secretos y la contraseña de Postgres). Para
  inspección usa solo nombres o no secretos:

  ```bash
  railway variable list --service api --json | jq -r 'keys[]'
  railway variable list --service dashboard --json |
    jq -r 'to_entries[] | select(.key|test("PORT|API_BASE_URL|DOCKERFILE")) | "\(.key)=\(.value)"'
  ```

## 3. Rollback

El rollback de código se hace en Railway desplegando de nuevo una revisión
anterior que esté `SUCCESS`:

1. Railway → proyecto `asistente` → environment `production` → servicio
   (`api` o `dashboard`) → **Deployments**.
2. Elige el deployment `SUCCESS` anterior → **Redeploy**.
3. O vuelve a subir un commit anterior desde tu máquina:

   ```bash
   git checkout <sha-anterior>
   railway up --service api --project <project-id> --environment <environment-id> --ci
   railway up --service dashboard --project <project-id> --environment <environment-id> --ci
   git checkout main
   ```

- **Advertencia:** Drizzle no revierte migraciones. Volver al código anterior
  es seguro si la migración nueva fue compatible hacia atrás; si una release
  incluyó una migración destructiva, restaura la base desde el backup previo
  (§4.3) en lugar de solo redeployar la imagen anterior.
- Si el deploy nuevo deja la API en crash-loop, revisa
  `railway logs --service api --deployment <deployment-id>`. Las causas típicas
  son: `Invalid environment` (secreto faltante/placeholder), migración fallida,
  `LLM_MODE=live` con clave inválida o falta de conexión a Postgres.
- Los deployments anteriores permanecen en Railway; los despliegues nuevos no
  borran las revisiones anteriores. Si necesitas reconstruir un commit viejo,
  usa `git worktree`/`git checkout` o revierte con un commit nuevo en `main`.

## 4. Respaldos, retención y restauración

Los scripts viven en `apps/api/scripts/` y la imagen de `api` incluye
`pg_dump`, `pg_restore` y `psql`. Railway Postgres tiene volumen persistente,
pero este repo **no programa backups automáticos**: hay que ejecutar
`backup:create` y `retention:run` manualmente o con un cron/runner externo.

### 4.1 Backup

- El dump se escribe en `BACKUP_DIR` (por defecto `backups/` dentro del
  contenedor, que es efímero entre despliegues). Para que persista en Railway:
  1. Monta un volumen de Railway en `api` (p. ej. en `/backups`).
  2. Define `BACKUP_DIR=/backups` en las variables de `api`.
  3. Opcional: si montas otro volumen/ruta externa, define
     `BACKUP_REMOTE_DIR`; el script copia el dump allí.
- Ejecuta el backup dentro del contenedor `api`:

  ```bash
  railway ssh --project <project-id> --environment <environment-id> --service api -- \
    pnpm backup:create
  ```

  Genera `/backups/automation-<timestamp>.dump` (formato custom de
  `pg_dump`). Si no configuraste volumen, copia el dump fuera del contenedor
  inmediatamente; el log imprime la ruta y el comando sugerido.
- Descarga/archiva el dump fuera de Railway (por ejemplo, canalizando el
  archivo por `railway ssh` a tu máquina o copiándolo desde el volumen):

  ```bash
  railway ssh --project <project-id> --environment <environment-id> --service api -- \
    cat /backups/automation-<timestamp>.dump > backups/automation-<timestamp>.dump
  ```

- RPO del piloto: define la frecuencia de backup (diaria como mínimo) y
  verifica que cada dump quede copiado fuera de Railway. Revisa los logs del
  último backup antes de darlo por bueno.

### 4.2 Retención

Borra `messages` y `events` anteriores a `retentionDays` de cada tenant
(`default` 90, mínimo 7), escribe `retention.run` en `audit_logs` y nunca borra
`leads`, `knowledge_items`, `config_versions` ni `tenants`. Es seguro
ejecutarlo manualmente; usa un advisory lock para evitar carreras.

```bash
railway ssh --project <project-id> --environment <environment-id> --service api -- \
  pnpm retention:run
```

Programa `backup:create` y `retention:run` con un cron/runner externo o un
servicio Railway Cron; si no, ejecútalos manualmente en cada ventana de
mantenimiento.

### 4.3 Simulacro de restore (mensual y antes del piloto)

Restaura en una base temporal del mismo Postgres, sin tocar producción, y
compara conteos; el script `restore.ts` imprime `PASS`/`FAIL` por tabla y sale
con código distinto de cero si algo difiere. El dump debe estar disponible
dentro del contenedor (volumen `/backups`):

```bash
railway ssh --project <project-id> --environment <environment-id> --service api -- sh -lc '
  set -e
  BASE="${DATABASE_URL%/*}"
  TARGET="$BASE/railway_restore"
  psql "$BASE/postgres" -c "CREATE DATABASE railway_restore"
  pnpm --filter @ab/api exec tsx scripts/restore.ts /backups/<dump> "$TARGET"
  psql "$BASE/postgres" -c "DROP DATABASE railway_restore"
'
```

- Toma el dump justo antes del simulacro: si hubo escrituras posteriores, los
  conteos pueden diferir y el script fallará aunque el restore sea válido.
- Debe terminar con `[restore] PASS — all row counts match` y borrar la base
  temporal (el `DROP DATABASE` va después; si el restore falla, bórrala a mano
  con `psql "$BASE/postgres" -c "DROP DATABASE IF EXISTS railway_restore"`).
- Registra fecha, dump usado y resultado en las notas de operación.

### 4.4 Recuperación ante desastre (base de producción)

Procedimiento destructivo: úsalo solo si la base está perdida o corrupta.
Detén/reduce el tráfico de la API primero si es posible y haz una copia del
estado actual antes de tocar producción.

```bash
railway ssh --project <project-id> --environment <environment-id> --service api -- sh -lc '
  pg_restore --no-owner --clean --if-exists --exit-on-error \
    --dbname="$DATABASE_URL" /backups/<dump>
'
```

Después verifica `curl -fsS https://api.wasistant.com/ready`, el login del
dashboard y los conteos con `psql` dentro del contenedor. Si se perdió el
proyecto completo de Railway, reprovisiónalo según
`docs/deployment/production-deployment.md`, restaura el último dump archivado
fuera de Railway y actualiza el webhook de Meta si cambió el hostname.
`restore.ts` no se usa aquí porque compara contra `DATABASE_URL` (la propia base
afectada).

## 5. Rotación de secretos y cambios de configuración

Regla general: actualiza `.env.production` local con `chmod 600`, pasa el valor
a Railway por stdin y deja que el servicio se redespliegue o hazlo con
`railway redeploy`. Nunca pongas secretos en `argv`, commits, tickets o chat.
`railway variable list` sin filtrar imprime valores resueltos: evítalo.

```bash
set -a; . ./.env.production; set +a
printf '%s' "$NUEVO_VALOR" | railway variable set KEY --stdin --service api
# sin --skip-deploys, Railway dispara un redeploy del servicio
```

| Secreto / config | Servicio | Notas |
|---|---|---|
| `LLM_API_KEY` | `api` | Si `LLM_MODE=live` y la clave es inválida/placeholder, la API no arranca. Verifica logs y `eval:ai` |
| `LLM_ENDPOINT`, `LLM_MODEL`, `LLM_MODE` | `api` | Mantén `LLM_MODE=live` en producción; el modelo debe aceptar `response_format: json_schema` estricto y `temperature` (0 y 0.3) |
| `LLM_TIMEOUT_MS` | `api` | Opcional, default `20000` ms por intento. El pipeline añade un reintento; el SDK no reintenta (`maxRetries: 0`) |
| `LLM_CAPACITY_MAX_CONCURRENT`, `LLM_CAPACITY_RESERVED_LIVE_SLOTS` | `api` | Opcionales; defaults `8` y `2`. Capacidad LLM por proceso compartida entre respuestas live y preview; preview no puede ocupar los slots reservados live |
| `PREVIEW_LLM_MAX_CONCURRENT`, `PREVIEW_LLM_MAX_PER_MINUTE` | `api` | Opcionales; defaults `2` y `60`. Límites globales de preview (además del límite por usuario de 20/min). Al agotarse, preview responde 429 `preview_capacity_exceeded` sin afectar al pipeline live. Límites en memoria por instancia |
| `WHATSAPP_TYPING_INDICATOR_ENABLED` | `api` | Opcional, default `false`. Envía `typing_indicator` junto al mark-as-read (best effort). Validar compatibilidad con la versión vigente de Cloud API tras #30 antes de activarlo en producción |
| `META_APP_SECRET` | `api` | Debe coincidir con Meta App Dashboard; si cambia, actualiza ambos |
| `META_VERIFY_TOKEN` | `api` | Actualiza también el handshake/webhook en Meta |
| `WHATSAPP_ACCESS_TOKEN` | `api` | Token permanente/vigente de Meta |
| `MAKE_WEBHOOK_SIGNING_SECRET` | `api` | Actualiza la firma en el escenario de Make |
| `JWT_SECRET` | `api` | Invalida todas las sesiones activas; los usuarios vuelven a iniciar sesión |
| `DASHBOARD_URL`, `API_BASE_URL` | `api` / `dashboard` | CORS y URLs de notificación; actualiza el webhook de Meta si cambia el dominio. En `dashboard`, `API_BASE_URL` se usa server-side |
| `Postgres` / `DATABASE_URL` | `Postgres` + referencia en `api` | Gestionado por Railway; `api` usa `${{Postgres.DATABASE_URL}}` (referencia, no pegues la URL). Rotación verificada: actualizar `POSTGRES_PASSWORD`, `PGPASSWORD` y `DATABASE_URL` en `Postgres` con `--skip-deploys`, ejecutar `ALTER USER postgres WITH PASSWORD` dentro de `api`, verificar que la referencia en `api` resuelve la nueva contraseña y `railway redeploy --service api -y`; confirmar `/ready` 200. Nunca imprimir la URL/contraseña en logs |
| `RAILWAY_TOKEN` | GitHub Secret | Project Token del environment `production`; si se filtra o vence, genera otro en Railway y actualiza `gh secret set RAILWAY_TOKEN` |

### Alertas al dueño por WhatsApp

Con `notifications.ownerAlerts.enabled=true`, los eventos `handoff.requested`,
`lead.created` y `alert.raised` envían una plantilla UTILITY al teléfono
autorizado del tenant (config publicada, sin migración de esquema):

```json
{
  "notifications": {
    "ownerAlerts": {
      "enabled": true,
      "phone": "+521555000000",
      "templateName": "owner_alert",
      "templateLanguage": "es"
    }
  }
}
```

Contrato de la plantilla en Meta (aprobada en el WABA del canal):
categoría UTILITY, dos parámetros de body `{{1}}` = etiqueta del evento y
`{{2}}` = detalle seguro. Ejemplo de body: `Wasi: {{1}}. {{2}}`. El código envía
solo etiqueta/detalle (nombre del cliente, motivo, campos faltantes o acción de
error); nunca cuerpos crudos de mensajes ni secretos. Los logs de
`owner_alert.*` no incluyen teléfonos. El teléfono se valida en formato E.164
(`+` y dígitos) y se normaliza sin `+` para Graph API.
Si el teléfono es el número de prueba de Meta, debe estar en la allowlist
(#30). Un fallo de envío se registra como `owner_alert.failed` con `errorCode`
y no rompe el pipeline. El editor estructurado del dashboard llegará en #25;
por ahora se edita desde el JSON de configuración.

### Edición de contenido legal (DRAFT / aprobación)

El contenido legal publicado (`/privacy-policy`, `/terms`, `/data-rights`) vive
en la tabla singleton `legal_content` (fila `id = 'default'`), editable en
`/settings/legal` por usuarios con `platform_role`:

- `admin`: puede editar y aprobar (autorrevisión registrada como `self_approved`).
- `legal`: puede editar y aprobar (registrado como `legal_reviewer`).
- Cualquier owner/staff de un tenant recibe 403.

Asignar rol (por ejemplo, el admin único):

```sql
update users set platform_role = 'admin' where email = 'dev@wasistant.com';
update users set platform_role = 'legal' where email = '<correo-revisor-legal>';
```

Reglas del editor:

- **Guardar** actualiza el contenido vigente y regresa `legal_content.status` a
  `draft`; las tres páginas muestran el banner **DRAFT**.
- **No hay botón Publicar.** El control legal es la aprobación explícita
  (**Aprobar contenido legal**), que cambia el estado a `approved` y quita el
  banner. Cualquier edición posterior vuelve a `draft`.
- Los `{{legal.*}}` se sustituyen con `legal_content.content.settings`. Un
  placeholder desconocido bloquea el guardado; uno sin dato muestra
  `[Pendiente: ...]` y bloquea la aprobación. Cada documento debe tener al
  menos un idioma (`es` o `en`); un idioma vacío simplemente no se muestra en la
  página pública.
- Si la fila no existe o la API no responde, las páginas públicas usan
  `docs/security/public/*.md` y `settings.json` como seed/fallback y respetan el
  `status` de su frontmatter (snapshot `approved`, sin banner DRAFT ni
  placeholders pendientes). Los datos de ejemplo se cargan en el editor si la
  BD está vacía.
- Cada guardado/aprobación queda en `audit_logs` (`tenant_id = NULL`,
  `legal_content.updated` / `legal_content.approved`).

### Conocimiento: fallo de auditoría en contención (#80)

Política híbrida: si falla el insert en `audit_logs` durante una operación de
contención (Archivar, o un `PATCH` **solo de status** que despublica
`published -> draft` o administra archivado), la mutación **se confirma igualmente**
para que la FAQ deje de ser elegible; se intenta registrar un evento durable
`events.type = 'audit.write_failed'` y se emite `[ALERT] audit.write_failed` en
logs. Crear, editar contenido, publicar y cualquier `PATCH` mixto de
contenido+status siguen siendo **fail-closed** (rollback completo si falla la
auditoría).

Verificación y reconciliación:

1. Confirmar que la FAQ quedó fuera de recuperación:
   ```sql
   select id, status, updated_at
   from knowledge_items
   where id = '<knowledge-id>';
   ```
   `archived` o `draft` no son elegibles por el asistente; solo `published` se
   usa en respuestas.
2. Buscar el fallo durable:
   ```sql
   select id, event_key, payload, occurred_at
   from events
   where type = 'audit.write_failed'
     and payload->>'entityId' = '<knowledge-id>'
   order by occurred_at desc;
   ```
   y revisar logs: `railway logs --service api --lines 200 | grep 'audit.write_failed'`.
3. Si `audit_logs` no tiene la fila canónica y se requiere para auditoría,
   usar los metadatos del evento (`action`, `actorUserId`, `entityType`,
   `entityId`, `fields`, `occurredAt`, `requestId`) y el log de alerta
   (`fallbackEventRecorded`/`fallbackEventInserted`, `fields`) para
   insertar/reconciliar manualmente la fila tras revisión del operador; si el
   fallo de auditoría persiste, revisar permisos/salud de `audit_logs`/Postgres
   antes de nuevas mutaciones.
4. Un fallo total de Postgres impide confirmar la propia mutación; tratarlo como
   incidente normal de base de datos. No hay reintento automático de auditoría en
   V1 (el evento durable es la pista de reconciliación).

Rotar un secreto de `api` (ejemplo sin exponer el valor):

```bash
read -rs -p 'Nuevo valor: ' NUEVO_VALOR; echo
printf '%s' "$NUEVO_VALOR" | railway variable set META_APP_SECRET --stdin --service api
unset NUEVO_VALOR
railway logs --service api --lines 100
```

### Comprobar el modo LLM

```bash
railway logs --service api --lines 200 | grep -E 'configured LLM gateway|offline classifier|Ignoring legacy|LLM_MODE=live'
railway ssh --project <project-id> --environment <environment-id> --service api -- \
  pnpm eval:ai --tenant <slug>
```

En producción debe verse el gateway configurado (`using the configured LLM
gateway`), no `offline classifier`. Si aparece offline con `LLM_MODE=live`, la
API no habría arrancado: revisa variables y logs. Nunca uses
`LLM_MODE=offline` en producción. `eval:ai --tenant <slug>` hace las preguntas de `docs/testing/eval-questions.json`
reales y consume tokens; sale con código 1 si hay mismatch o error. Con el
modelo de razonamiento actual cada llamada puede tardar ~7 s; vigila los
tiempos si cambias de modelo (timeout del cliente: 20 s + reintento).

## 6. Salud, monitoreo y mantenimiento

```bash
curl -fsS https://api.wasistant.com/health       # {"ok":true}
curl -fsS https://api.wasistant.com/ready        # API + select 1 a Postgres
curl -fsS https://app.wasistant.com/api/health   # {"ok":true}
railway logs --service api --lines 200 | grep '\[ALERT\]'
railway deployment list --service api --json | jq -r '.[0:5][] | "\(.id) \(.status) \(.createdAt)"'
railway deployment list --service dashboard --json | jq -r '.[0:5][] | "\(.id) \(.status) \(.createdAt)"'
```

- Alertas en logs: `[ALERT] reply.failed: classification failed`,
  `[ALERT] reply.failed: reply generation failed`, `[ALERT] sweeper failed`,
  `[ALERT]` de envío/notificación. Revisa `messages`/`events` con las consultas
  de `docs/operations/useful-queries.md`.
- En Railway → proyecto → Usage/Billing, vigila el consumo del plan Hobby; el
  barrido cada 60 s mantiene Postgres y API activos. Un consumo excesivo o un
  límite de uso puede pausar servicios.
- Revisa semanalmente: último backup archivado fuera de Railway, retención
  ejecutada, espacio del volumen Postgres, certificados/dominios activos en
  `railway domain status` y la fecha del último simulacro de restore.
- Monitorea la latencia del proveedor LLM: el cliente corta a los 20 s y hace
  un reintento; cambios de modelo pueden afectar el tiempo de respuesta de
  WhatsApp.

## 7. Incidentes comunes

| Síntoma | Diagnóstico / acción |
|---|---|
| Deploy falla: `healthcheck failed: ... :8080/...: connection refused` | Falta `PORT` en el servicio: `dashboard=3000`, `api=3001`. Defínelo y `railway redeploy --service <svc> -y` |
| Push a `main` no despliega | ¿`DEPLOY_ENABLED=true`? ¿`verify` verde? ¿environment `production` esperando aprobación? ¿`RAILWAY_PROJECT_ID`/`RAILWAY_ENVIRONMENT_ID` correctos? |
| `deploy-railway` falla por token/`Not Authorized` | Revisa `RAILWAY_TOKEN` (Project Token del environment `production`); si el CLI da `Not signed in`, verifica versión o actualiza `@railway/cli` en el workflow |
| API falla en pre-deploy (`db:migrate`) | `railway logs --service api --deployment <id>`. Causas típicas: Postgres caído/sin volumen, `DATABASE_URL` mal referenciada, migración incompatible |
| API no arranca: `Invalid environment` | Falta `META_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `META_VERIFY_TOKEN`, `JWT_SECRET`, `MAKE_WEBHOOK_SIGNING_SECRET` o `LLM_MODE=live` con clave vacía/placeholder. Corrige variables y redeploy |
| Dashboard muestra "No se pudo conectar con el servidor" (`502 upstream_unavailable`) | La API no responde o `API_BASE_URL` del dashboard no es `https://api.wasistant.com`; revisa `/health` de la API y DNS/TLS |
| Webhook responde 403 | `META_APP_SECRET` no coincide con Meta o el payload no está firmado con ese secreto; corrige variable y redeploy `api` |
| Handshake de Meta falla | `META_VERIFY_TOKEN` en Meta distinto al de Railway; corrige y redeploy `api` |
| Mensajes `failed` / `reply.failed` | Revisa `railway logs --service api --lines 200` buscando `[ALERT]`; revisa `messages.status/error` y `events`; si es LLM, valida soporte de `json_schema` estricto, `temperature` y latencia; si es WhatsApp, token vencido o ventana de 24 h (`409 outside_service_window`) |
| Dominio `CREATING` / certificado pendiente | Revisa que el CNAME y el TXT `_railway-verify.<host>` estén en Spaceship con etiquetas relativas, sin proxy y sin tocar raíz/www/MX; consulta `railway domain status <dominio> --service <svc> --json` |
| `railway variable list` mostró valores en pantalla | No pegues la salida en tickets/chat; rota los secretos expuestos (incluida la contraseña de Postgres si apareció) |
| Crédito/límite de Railway agotado | Revisa Usage/Billing del workspace; recarga o ajusta el plan. Hobby no duerme servicios por inactividad como Free |
| Restore falla en simulacro | ¿El dump está dentro del contenedor (`/backups`)? ¿La base temporal se creó? ¿Hubo escrituras posteriores al dump? Toma un dump fresco y repite |

## 8. Referencias

- `docs/deployment/production-deployment.md` — provisión, variables, dominios, CI y tenant.
- `docs/deployment/local-setup.md` — entorno local y troubleshooting.
- `docs/operations/backup-restore.md` — detalles de backup/restore.
- `docs/operations/useful-queries.md` — SQL de auditoría y diagnóstico.
- `docs/security/privacy.md`, `docs/security/data-inventory.md` — datos y retención.
