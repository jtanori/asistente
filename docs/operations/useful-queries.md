# Useful queries

Run with `psql "$DATABASE_URL"` (or through `psql -d automation`).

## Audit coverage (§7.3)

```sql
-- login success / failure
select action, actor, details->>'result' as result, created_at
from audit_logs where action = 'auth.login' order by created_at desc;

-- password changes
select actor, details->>'result', created_at
from audit_logs where action = 'auth.change_password' order by created_at desc;

-- config publishes (one row per publish)
select actor, details->>'version', created_at
from audit_logs where action = 'settings.published' order by created_at desc;

-- knowledge CRUD
select action, entity_id, actor, created_at
from audit_logs where action like 'knowledge.%' order by created_at desc;

-- knowledge audit fallback events (audit_logs insert failed during containment)
select id, event_key, payload, occurred_at
from events
where type = 'audit.write_failed'
  -- and tenant_id = '<tenant-id>'
order by occurred_at desc limit 50;

-- verify a knowledge item left assistant eligibility
select id, status, updated_at
from knowledge_items
where id = '<knowledge-id>';
-- status='archived' (or draft after unpublish) is not eligible; only published is used by the assistant

-- takeover / release
select action, details->>'from' as from_owner, details->>'to' as to_owner, created_at
from audit_logs where action in ('conversation.takeover','conversation.release')
order by created_at desc;

-- retention runs (counts per sweep)
select created_at, details->>'messagesDeleted' as messages,
       details->>'eventsDeleted' as events, details->>'retentionDays' as days
from audit_logs where action = 'retention.run' order by created_at desc;

-- export / destructive delete
select action, actor, details, created_at
from audit_logs where action in ('tenant.export','tenant.delete')
order by created_at desc;
```

## Operations

```sql
-- is the pipeline healthy right now?
select status, count(*) from messages
 where direction = 'inbound' and processed_at is null and created_at < now() - interval '1 minute'
 group by status;                       -- expect: no rows

-- unanswered backlog (should be empty)
select count(*) from conversations c
 where c.owner = 'automated'
   and not exists (select 1 from messages m
                    where m.conversation_id = c.id and m.direction = 'outbound');

-- delivery failures (what the Panel shows as "Mensajes fallidos")
select m.id, m.status, left(m.body, 60), m.created_at
from messages m where m.status = 'failed' order by m.created_at desc limit 20;

-- webhook deliveries that never reached Make.com
select event_key, payload->>'deliveryStatus', payload->>'deliveryError'
from events where payload->>'deliveryStatus' = 'failed'
order by created_at desc limit 20;

-- one published config per tenant (should always return one row per tenant)
select tenant_id, count(*) from config_versions where status = 'published'
 group by tenant_id having count(*) > 1;
```
