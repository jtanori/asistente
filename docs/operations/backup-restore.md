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
  del repo; en el contenedor de producción es `/backups`).
- `BACKUP_REMOTE_DIR=/mnt/backups` copia cada dump fuera del host; sin ella el
  script imprime el comando `cp` sugerido. **Un dump que solo vive en el host de
  la base de datos no es un backup.**
- En producción el script corre dentro del contenedor de la API con los secretos
  montados por `_FILE`; el directorio `./backups` del host debe pertenecer al
  uid `1000` (`node`), porque la imagen corre sin privilegios.
- Horario sugerido: nocturno (`0 3 * * *`) y antes de cada migración. Ver
  `docs/deployment/operations-runbook.md`.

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

En producción, el equivalente se ejecuta dentro del contenedor de la API contra
una base temporal en el mismo Postgres (nunca contra `automation_prod`). La URL
temporal se arma dentro del contenedor a partir del archivo de secreto, sin
pegar contraseñas en la terminal:

```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  createdb -U app_user automation_restore
docker compose -f docker-compose.prod.yml exec -T api sh -lc '
  TARGET_URL="$(sed "s#/automation_prod#/automation_restore#" /run/secrets/database_url)"
  pnpm --filter @ab/api exec tsx scripts/restore.ts /backups/automation-<timestamp>.dump "$TARGET_URL"
'
```

Al terminar el simulacro borra la base temporal:
`docker compose -f docker-compose.prod.yml exec -T postgres dropdb -U app_user automation_restore`.
Ver `docs/deployment/operations-runbook.md` para el procedimiento completo.

## Simulacro de restore (antes del piloto y luego mensual)

1. Tomar un backup.
2. Restaurarlo en una base temporal como arriba.
3. Confirmar que todas las tablas reportan `PASS`.
4. Registrar fecha y salida en las notas de operación/incidentes.
5. Borrar la base temporal.

**Objetivos de recuperación (piloto):** RPO = 24 h (dump nocturno), RTO ≈ 5 min
(un `pg_restore` + verificación). Si el host muere con solo dumps locales, el RPO
es el de la última copia fuera del host — de ahí `BACKUP_REMOTE_DIR`.
