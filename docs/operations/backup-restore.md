# Backup & restore

## Backup

```bash
pnpm --filter @ab/api exec tsx scripts/backup.ts
# → backups/automation-<timestamp>.dump   (pg_dump custom format, ~40 KB for the demo set)
```

- Connection details are passed to `pg_dump` through `PG*` environment
  variables — they never appear in `argv`.
- Set `BACKUP_REMOTE_DIR=/mnt/backups` to copy each dump off the host; without
  it the script prints the copy command instead. **A dump that only lives on the
  database host is not a backup.**
- Suggested schedule: nightly (`0 3 * * *`) plus before every migration.

## Restore (and the drill)

```bash
createdb automation_restore   # or: docker compose exec postgres createdb …
pnpm --filter @ab/api exec tsx scripts/restore.ts \
  backups/automation-<timestamp>.dump \
  postgresql://postgres:postgres@127.0.0.1:5432/automation_restore
```

The script restores with `--clean --if-exists --no-owner`, then compares row
counts for `tenants, users, contacts, conversations, messages, leads,
knowledge_items, config_versions, tenant_channels` between the source and the
restored database and prints `PASS`/`FAIL` per table. Non-zero exit on any
mismatch.

## Restore drill (do this before the pilot, then monthly)

1. Take a backup.
2. Restore it into a scratch database as above.
3. Confirm every table reports `PASS`.
4. Log the date and the output in the incident/ops notes.
5. Drop the scratch database.

**Recovery objectives (pilot):** RPO = 24h (nightly dump), RTO ≈ 5 min (one
`pg_restore` + verification). If the host dies with only local dumps, RPO is
whatever the last off-host copy was — hence `BACKUP_REMOTE_DIR`.
