# Entorno local — Asistente Bilingüe

Esta guía deja el proyecto corriendo **solo en tu máquina**, aislado de otros
proyectos (Postgres en el puerto `55432`, nunca el `5432`). Todo lo que se prueba
aquí es lo mismo que luego se verifica en CI y se despliega a Railway.

## Requisitos

| Herramienta | Versión / nota |
|---|---|
| Node.js | 24 LTS (`engines.node` ≥ 24.0.0; CI y Docker usan 24) |
| pnpm | `12.30.1` vía corepack (`packageManager` del `package.json`) |
| Docker | Docker Desktop / Engine con Compose v2 |
| Git | — |

```bash
corepack enable
pnpm --version        # debe imprimir 12.30.1
docker compose version
```

## Puesta en marcha (primera vez)

```bash
pnpm install
cp .env.example .env  # trae defaults locales válidos; reemplázalos para proveedores reales
pnpm db:up            # PostgreSQL 16 aislado en 127.0.0.1:55432
pnpm db:migrate       # aplica las migraciones de packages/database
pnpm db:seed          # tenant demo Casa Pelícano + 14 ítems de conocimiento
pnpm dev              # @ab/api + @ab/dashboard en paralelo; puertos desde .env
```

En **otra terminal**, espera a que base, API y dashboard respondan:

```bash
pnpm local:ready
```

Abre la URL de `DASHBOARD_URL` de tu `.env` (por defecto
<http://localhost:3000>). Usuario sembrado: `owner@demo.local` /
`demo1234!`. El seed marca `must_change_password=true`: la API responde
`403 password_change_required` hasta cambiar la contraseña.

`pnpm dev` carga el `.env` de la raíz (el entorno del shell gana) y deriva
`PORT` de Next desde `DASHBOARD_URL`; para evitar colisiones con otro proyecto
que use el puerto 3000, cambia `API_PORT`, `API_BASE_URL` y `DASHBOARD_URL` en
`.env` (por ejemplo `3101`, `http://localhost:3101` y
`http://localhost:3100`). `pnpm local:ready` usa esos mismos valores.

### Esperar a que el stack esté listo

- La API suele escuchar en el `API_PORT` configurado (por defecto `:3001`) en segundos.
- El dashboard escucha en el puerto de `DASHBOARD_URL` y tarda más en la primera compilación (`Ready in …`, ~30s en
  máquinas lentas) y el primer request a `/login` compila middleware/rutas
  antes de responder; un `curl` prematuro puede devolver `000`.
- `pnpm local:ready` hace polling ligero (sin build ni tests) de PostgreSQL,
  `GET /health`, `GET /ready`, `GET /api/health` y `GET /login`. Acepta
  `LOCAL_READY_TIMEOUT` en segundos (por defecto 120) y sale con código 1 y una
  pista accionable si algo no responde.
- En una máquina con recursos limitados, deja build y suite completa para CI;
  en local usa `pnpm local:ready`, typecheck/lint acotado o tests puntuales.

Comprobaciones manuales equivalentes:

```bash
curl -fsS http://localhost:3001/health          # {"ok":true}
curl -fsS http://localhost:3001/ready           # select 1 contra Postgres
curl -fsS http://localhost:3000/api/health      # {"ok":true}
```

## Stack local aislado

`docker-compose.yml` define un stack propio para no chocar con otros proyectos
de la máquina:

| Recurso | Nombre / valor |
|---|---|
| Proyecto Compose | `asistente-local` |
| Contenedor | `ab-postgres` |
| Volumen de datos | `ab-pgdata` |
| Puerto en host | `127.0.0.1:55432` → `5432` (solo loopback) |
| Bases | `automation` (desarrollo) y `automation_test` (tests de integración) |
| Usuario / contraseña locales | `postgres` / `postgres` (solo desarrollo) |

- El script `scripts/postgres-init.sql` crea `automation_test` **al inicializar
  un volumen nuevo**. Si el volumen ya existía sin esa base:
  `docker compose exec postgres createdb -U postgres automation_test`.
- Si `55432` está ocupado, arranca con otro puerto y actualiza `DATABASE_URL` y
  `DATABASE_URL_TEST` en `.env`:
  `AB_POSTGRES_PORT=55433 pnpm db:up`.
- `docker compose down` detiene el stack conservando datos; `docker compose down -v`
  **borra** el volumen local (`ab-pgdata`) y obliga a migrar/sembrar de nuevo.

## Variables de entorno locales

`.env` no se versiona (`.gitignore`: `.env`, `.env.*`, `secrets/`). Referencia:
`.env.example`.

| Variable | Valor local | Nota |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@127.0.0.1:55432/automation` | base de desarrollo |
| `DATABASE_URL_TEST` | `…:55432/automation_test` | tests de integración |
| `META_APP_SECRET`, `META_VERIFY_TOKEN` | `dev-…` locales | valores de desarrollo; en producción se rechazan placeholders |
| `WHATSAPP_ACCESS_TOKEN` | `placeholder-token-dev` | el simulador no llama a Meta |
| `JWT_SECRET` | ≥ 32 caracteres | firma de sesión |
| `MAKE_WEBHOOK_SIGNING_SECRET` | ≥ 16 caracteres | handoff a Make.com |
| `LLM_MODE` | `offline` | ver abajo |
| `LLM_API_KEY` | vacío | sin clave → gateway offline determinista |
| `LLM_MODEL` | `gpt-4o-mini` | — |
| `LLM_ENDPOINT` | `https://api.openai.com/v1` | URL base OpenAI-compatible |
| `API_PORT`, `API_BASE_URL`, `DASHBOARD_URL` | `3001`, `http://localhost:3001`, `http://localhost:3000` | el dashboard llama a la API vía `API_BASE_URL` |

`.env.example` incluye placeholders locales (`dev-…` / `placeholder-…`) que
`env.ts` acepta fuera de producción; con `NODE_ENV=production` se rechazan.
Copia el ejemplo tal cual para desarrollo y sustituye solo lo que necesites.

Cualquier `VAR_FILE=/ruta` en el entorno se lee al arrancar y se expone como
`VAR` (lo aplican `apps/api/src/env.ts`, `apps/api/scripts/load-env.ts` y
`packages/database/drizzle.config.ts`). En local no hace falta; en producción es
el mecanismo de secretos de Docker.

### Páginas legales (Markdown)

Las páginas públicas `/privacy-policy`, `/terms` y `/data-rights` renderizan los
Markdown de `docs/security/public/` (`privacy-policy.md`, `terms.md`,
`data-rights.md`) y resuelven sus placeholders `{{legal.*}}` con
`docs/security/public/settings.json` como fallback. El frontmatter
`status: draft` muestra el banner DRAFT; `status: approved` lo oculta. El
snapshot del repo está en `status: approved` con los settings aprobados
conforme a la aprobación legal registrada en #9. En local se leen del repo; se
puede fijar `LEGAL_DOCS_DIR` para apuntar a otro directorio.

### LLM en local

- Por defecto en local (`LLM_MODE=offline` en `.env.example` + `LLM_API_KEY=`
  vacío) la API usa el **gateway offline** determinista y lo indica en el log.
  No hay llamadas externas. `LLM_MODE=auto` sigue disponible (offline si la
  clave está vacía/placeholder, live si hay clave real), pero no es el default
  del ejemplo local.
- Para usar un proveedor real OpenAI-compatible (OpenAI, Ollama/LM Studio/vLLM
  local, etc.) pon en `.env` algo como:

  ```ini
  LLM_MODE=live
  LLM_ENDPOINT=http://localhost:11434/v1
  LLM_API_KEY=ollama-local
  LLM_MODEL=llama3.2
  ```

  Con `LLM_MODE=live` la API **falla al arrancar** si la clave está vacía o
  tiene forma de placeholder (`dev-`, `placeholder-`, `replace-me`, `changeme`,
  `choose-a-random`, `sk-dev-`). Cualquier otra clave no vacía se acepta.
- El proveedor debe soportar Chat Completions con `response_format:
  {"type":"json_schema","strict":true}` y `temperature` 0 / 0.3. Si no, el
  modelo no es compatible sin cambio de código.
- No hay fallback automático a offline si el proveedor falla: la clasificación
  marca el mensaje `failed` + alerta, y la respuesta registra
  `[ALERT] reply.failed`.
- Las variables antiguas `OPENAI_API_KEY` / `OPENAI_MODEL` se ignoran con un
  aviso en el log. El proceso hereda el entorno del shell y `dotenv` no lo
  sobrescribe, así que el aviso también aparece si están exportadas en tu
  shell aunque no estén en `.env`. Compruébalo sin imprimir valores con
  `env | cut -d= -f1 | grep OPENAI_`; para arrancar sin el aviso usa
  `env -u OPENAI_API_KEY -u OPENAI_MODEL pnpm dev` o `unset OPENAI_API_KEY
  OPENAI_MODEL` en esa terminal.

## Comandos del día a día

| Tarea | Comando |
|---|---|
| API + dashboard | `pnpm dev` |
| Esperar readiness local (DB + API + dashboard) | `pnpm local:ready` |
| Solo API / solo dashboard | `pnpm dev:api` / `pnpm dev:dashboard` |
| Tests unitarios (sin DB) | `pnpm test` |
| Tests de integración (API vs `automation_test`) | `pnpm test:integration` |
| E2E del hilo (assistant vs staff) | `pnpm --filter @ab/dashboard test:e2e` (requiere `pnpm --filter @ab/dashboard build` y `pnpm --filter @ab/dashboard exec playwright install chromium`) |
| Capturas full-page opcionales | `pnpm screenshots` (requiere build + Chromium; salida en `artifacts/screenshots/`, ignorado en git; override con `SCREENSHOTS_DIR`) |
| Typecheck / lint | `pnpm typecheck` / `pnpm lint` |
| Todas las compuertas de CI en local | `pnpm verify` (alias: `pnpm ci:local`) |
| Simular entrada (webhook firmado) | `pnpm simulate:inbound "Hola, ¿a qué hora es el check-in?"` |
| Webhook firmado con `--id` | `pnpm simulate:inbound "¿Hay Wi-Fi?" --id wamid.SIM.DUPTEST` |
| Eval IA sin llamadas (wiring) | `pnpm eval:ai --dry-run` |
| Eval IA real (requiere modo live + clave) | `pnpm eval:ai --tenant casa-pelicano-demo` |
| Backup local | `pnpm backup:create` |
| Restore + verificación | `pnpm backup:restore <dump> <url-destino>` |
| Retención | `pnpm retention:run` |
| Bootstrap de tenant | `pnpm bootstrap:tenant --name … --phone-number-id … --email … --knowledge faq.json` |
| Auditar dependencias / escanear secretos | `pnpm audit:gate` / `pnpm secrets` |
| Regenerar migraciones tras cambiar el esquema | `pnpm db:generate && pnpm db:migrate` |

`pnpm dev` ejecuta solo `@ab/api` y `@ab/dashboard`. La app Next.js legacy de la
raíz (`pnpm dev:legacy`, `src/`) es V1: otra base de datos/login y **choca con
la API en el puerto 3001** (M7). No la arranques.

## Flujo de prueba de punta a punta (sin Meta)

1. `pnpm dev`.
2. `pnpm simulate:inbound "¿A qué hora es el check-in?"` — el simulador firma el
   payload con `META_APP_SECRET`; la API lo acepta y el procesador responde.
3. Verifica en la base local:

   ```bash
   docker compose exec postgres psql -U postgres -d automation -c \
     "select direction, status, left(body,60) from messages order by created_at desc limit 4;"
   ```

4. Con el gateway offline las respuestas son deterministas; para probar el
   modelo real usa `LLM_MODE=live` y ejecuta `pnpm eval:ai`.

## Solución de problemas

| Síntoma | Causa / acción |
|---|---|
| `test database is not reachable` | `pnpm db:up`; si el volumen es viejo, crea `automation_test` (ver arriba) |
| `port is already allocated` en 55432 | usa `AB_POSTGRES_PORT=55433 pnpm db:up` y ajusta las dos URLs en `.env` |
| `EADDRINUSE` en 3001 | otro proceso (¿la app legacy?) usa el puerto; detenlo, no uses `dev:legacy` |
| `pnpm local:ready` falla con `Not ready after` | revisa la pista por cada `✗` (DB → `pnpm db:up`; API → terminal de `pnpm dev`; dashboard → espera compilación de Next) |
| Login muestra "No se pudo conectar con el servidor" | la API no está corriendo o `API_BASE_URL` está mal; el route handler devuelve `503 upstream_unavailable` |
| Tras login la pantalla no cambia | recarga forzada; el arreglo usa navegación completa (`hardNavigate`) para invalidar la caché del App Router |
| La API dice `LLM_MODE=live requires a real LLM_API_KEY` | define una clave real o no-placeholder, o usa `LLM_MODE=auto`/`offline` |
| Aparece `[env] Ignoring legacy OPENAI_…` | si está en `.env`, cámbialo a `LLM_API_KEY` / `LLM_MODEL`; si viene del shell (el entorno gana sobre `.env`), usa `env -u OPENAI_API_KEY -u OPENAI_MODEL pnpm dev` o `unset OPENAI_API_KEY OPENAI_MODEL`; verifica nombres con `env \| cut -d= -f1 \| grep OPENAI_` |
| `pnpm eval:ai` sale con código 1 | el modo efectivo es offline o hubo un mismatch del modelo; revisa la salida |

Despliegue: `docs/deployment/production-deployment.md` (Railway Hobby) y
`docs/deployment/operations-runbook.md`.
