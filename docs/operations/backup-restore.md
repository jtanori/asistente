# Backup y restore

Los scripts viven en `apps/api/scripts/` y necesitan `pg_dump`, `pg_restore` y
`psql` (la imagen de la API ya los incluye). La URL de conexión se pasa por
variables `PG*`, nunca en `argv`.

## Backup

```bash
pnpm backup:create
# equivale a: pnpm --filter @ab/api exec tsx scripts/backup.ts
# → backups/automation-<timestamp>.dump   (pg_dump formato custom)
```

- `BACKUP_DIR` cambia el directorio de salida (por defecto `backups/` en la raíz
  del repo). En Railway el filesystem del contenedor es efímero: monta un
  volumen en `api` (p. ej. `/backups`) y define `BACKUP_DIR=/backups` si quieres
  que el dump sobreviva a redeploys.
- `BACKUP_REMOTE_DIR=/mnt/backups` copia cada dump a otra ruta/volumen; sin ella
  el script imprime el comando `cp` sugerido. **Un dump que solo vive en el
  contenedor o en el host de la base de datos no es un backup**: descárgalo
  fuera de Railway.
- En producción se ejecuta dentro del contenedor `api` con sus variables
  (incluida `DATABASE_URL` de Railway); el contenedor corre como usuario `node`
  (uid `1000`), así que el volumen de backups debe ser escribible por ese uid.

```bash
railway ssh --project <project-id> --environment <environment-id> --service api -- \
  pnpm backup:create
```

- Horario sugerido: nocturno (diario) y antes de cada migración riesgosa.
  Railway no programa crons por sí solo para estos servicios: usa un runner
  externo/servicio Railway Cron. Ver `docs/deployment/operations-runbook.md`.

## Restore (y simulacro)

El destino debe existir antes de restaurar. En local (stack aislado en el puerto
55432):

```bash
docker compose exec -T postgres createdb -U postgres automation_restore
pnpm backup:restore backups/automation-<timestamp>.dump \
  postgresql://postgres:postgres@127.0.0.1:55432/automation_restore
```

El script restaura con `--clean --if-exists --no-owner` y luego compara el
conteo de filas de `tenants, users, contacts, conversations, messages, leads,
knowledge_items, config_versions, tenant_channels` entre la base de origen
(`DATABASE_URL` del entorno) y la restaurada, e imprime `PASS`/`FAIL` por tabla.
Sale con código distinto de cero ante cualquier diferencia.

En producción (Railway), el equivalente se ejecuta dentro del contenedor `api`
contra una base temporal en el mismo Postgres (nunca contra la base de
producción `railway`). La URL temporal se arma dentro del contenedor a partir
de `DATABASE_URL`, sin pegar contraseñas en la terminal:

```bash
railway ssh --project <project-id> --environment <environment-id> --service api -- sh -lc '
  set -e
  BASE="${DATABASE_URL%/*}"
  TARGET="$BASE/railway_restore"
  psql "$BASE/postgres" -c "CREATE DATABASE railway_restore"
  pnpm --filter @ab/api exec tsx scripts/restore.ts /backups/automation-<timestamp>.dump "$TARGET"
  psql "$BASE/postgres" -c "DROP DATABASE railway_restore"
'
```

- El dump debe estar disponible dentro del contenedor (p. ej. volumen montado
  en `/backups`).
- Si el restore falla, borra la base temporal:
  `psql "$BASE/postgres" -c "DROP DATABASE IF EXISTS railway_restore"` desde el
  mismo contenedor.
- Ver `docs/deployment/operations-runbook.md` para el procedimiento completo.

## Simulacro de restore (antes del piloto y luego mensual)

1. Tomar un backup.
2. Restaurarlo en una base temporal como arriba.
3. Confirmar que todas las tablas reportan `PASS`.
4. Registrar fecha y salida en las notas de operación/incidentes.
5. Borrar la base temporal.

**Objetivos de recuperación (piloto):** RPO = 24 h (dump diario archivado fuera
de Railway), RTO ≈ 5 min (un `pg_restore` + verificación). Si el contenedor o el
proyecto Railway muere con solo dumps locales, el RPO es el de la última copia
fuera de Railway — de ahí `BACKUP_REMOTE_DIR` y la copia externa.
