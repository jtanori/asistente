# Data inventory

Cross-reference for `privacy.md` — every table, its PII, and its deletion path.

| Table | PII columns | Deleted by retention? | Deleted by `DELETE /api/tenant/data`? |
|---|---|---|---|
| `tenants` | name, slug | no | yes (cascade) |
| `tenant_channels` | phone_number_id (business number) | no | yes (cascade) |
| `users` | email, full_name, password_hash | no | yes (cascade) |
| `contacts` | phone, name, wa_id | no | yes (cascade) |
| `conversations` | — (links to contact) | no | yes (cascade) |
| `messages` | body (content) | **yes — `retentionDays`** | yes (cascade) |
| `leads` | payload: name, date, partySize, service | **never** (explicit rule) | yes (cascade) |
| `knowledge_items` | none (business content) | **never** | yes (cascade) |
| `config_versions` | none | **never** | yes (cascade) |
| `events` | payload summary (customer name, language, reason; knowledge gap question text) | **yes — `retentionDays`** | yes (cascade) |
| `legal_content` | platform legal data: entity name/address, ARCO/DPO names, emails, phones | **no** (global platform config) | no (edited via `/settings/legal`; global, not tenant-scoped) |
| `audit_logs` | actor (user id/email), actions | no | yes (cascade); the delete itself is re-inserted unattributed |
| app logs (stdout) | phone last-4 only, ids, outcomes | per log transport | n/a |

Retention: `apps/api/scripts/retention.ts` (messages + events only).
Export: `GET /api/tenant/export` (streamed). Deletion: `DELETE /api/tenant/data`.
