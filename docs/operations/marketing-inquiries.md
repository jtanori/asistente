# Marketing inquiries — operations and privacy

Public contact/pricing inquiries are accepted at `/contact` (ES) and
`/en/contact` (EN) and stored through `POST /api/public/inquiry` (Fastify,
registered in `apps/api/src/routes/marketing.ts`). The dashboard route handler
`apps/dashboard/app/api/public/inquiry/route.ts` proxies only the allow-listed
inquiry fields and adds per-client throttling.

## Destination and access

- **Primary destination:** PostgreSQL table `public.marketing_inquiries`
  (migration `0009_perfect_darwin.sql`) with fields `id`, `locale`, `name`,
  `business_name`, `email`, `phone`, `industry`, `message`, `source_path`,
  `status` (`new | contacted | closed`), `consent_at`, `created_at`,
  `updated_at`.
- **Who can access:** platform operators with database access only. There is
  no public read API, no tenant endpoint and no operator UI in this release;
  prospects never see another prospect's inquiry. Do not log inquiry bodies,
  email addresses or phone numbers.
- **Audit trail:** each stored inquiry writes `audit_logs` action
  `marketing.inquiry.received` with `entity_type = marketing_inquiry`,
  `entity_id`, and non-PII metadata (`industry`, `locale`, `source_path`).
- **Notification:** this release stores inquiries durably for manual
  triage/follow-up. Do not claim automated email delivery; a provider/ESP
  integration is tracked separately.

## Retention and deletion

- Retain inquiries only as long as needed to respond and follow up on the
  prospect's request; review open inquiries periodically and mark/close handled
  rows with `status = 'contacted' | 'closed'`.
- Default operational retention target: **12 months after last contact** unless
  a legal/contractual obligation requires longer. Delete expired rows in a
  controlled database maintenance step (and any associated audit retention
  policy), without logging PII in shell history/tickets.
- Keep consent timestamps (`consent_at`) with the record; do not reuse inquiry
  data for unrelated marketing without fresh consent.

## Abuse and validation controls

- Client + server Zod validation (required name/business/email/industry/message
  minimum 10 chars/consent; optional phone/source path length + shape bounds).
- Honeypot field `website` is hidden from users; filled submissions receive a
  generic success response without storing anything.
- Per-client rate limit in the dashboard route handler: **5 submissions per
  hour per client IP** (`lib/marketing-rate-limit.ts`); in-memory/single
  dashboard instance, with `Retry-After` on 429.
- Coarse Fastify API ceiling: **30 requests per minute per API IP** as a direct
  API protection; the dashboard proxy remains the public client boundary.
- Body size is capped in the proxy (12k chars) and Fastify `bodyLimit` applies;
  no secrets are required in the browser and no PII is returned in responses.

## Escalation / follow-up

1. Query `marketing_inquiries` where `status = 'new'` (or use approved
   read-only ops tooling) — never paste PII into shared tickets.
2. Contact the prospect using the stated email/phone; update status to
   `contacted` / `closed`.
3. If the prospect asks for deletion or exercises privacy rights, handle via
   the approved privacy/ARCO contact process and delete/anonymize the row as
   appropriate.
