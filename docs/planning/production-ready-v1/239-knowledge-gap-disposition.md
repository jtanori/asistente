# Plan — #239 resolve/link workflow for unanswered questions (gaps)

## Context and evidence

- `api.ts` `GET /knowledge-gaps?days=7|30|90` aggregates `events` rows with
  `type='knowledge.gap'` per tenant by `payload->>'normalizedQuestion'` and
  `payload->>'locale'` (count/last_seen/sample), limit 100, window days. Events
  are created idempotently by `recordKnowledgeGap()` and retained/deleted by
  `apps/api/scripts/retention.ts`.
- Dashboard gaps view (`knowledge-screen.tsx`) has `Usar como pregunta` only;
  no dispositions/API/schema exist. `knowledgeItems` are tenant-scoped and
  status `draft|published|archived`.
- Issue has an explicit gate: product/API contract documented and **approved
  before schema/API changes**.

## Proposed product / API contract (requires approval before implementation)

### Disposition model

- Scope: per tenant + deterministic gap key (normalized question + locale), no
  raw question text stored in the disposition table (privacy-minimal).
- New table `knowledge_gap_dispositions` (migration `0010_*` following repo
  migration/journal/snapshot convention):
  - `id uuid pk`, `tenant_id uuid not null references tenants(id) on delete
    cascade`, `gap_key text not null` (SHA-256 hex of
    `${normalizedQuestion}\0${locale ?? ""}`), `locale varchar(2)` nullable/empty
    normalized, `status` pg enum `resolved | dismissed | linked`,
    `knowledge_item_id uuid nullable references knowledge_items(id) on delete set
    null`, `resolved_by uuid nullable`, `resolved_at timestamptz not null
    default now()`, timestamps; unique `(tenant_id, gap_key)`, index
    `(tenant_id, status, resolved_at)`; check/validation in API that linked item
    belongs to same tenant (application-level + optional composite guard not
    needed schema FK cross-column).
  - No question text in audit details/logs; audit actions
    `knowledge_gap.resolved|dismissed|linked` entityType `knowledge_gap`,
    entityId `gap_key`/hash, details `{ disposition, locale, knowledgeItemId? }`.
  - Retention: `retention.ts` deletes dispositions whose `resolved_at` is older
    than tenant `retentionDays` (metadata aligned with event window); document in
    `docs/operations/marketing-inquiries.md`-style ops doc or new
    `docs/operations/knowledge-gaps.md`.
- Semantics: a disposition suppresses gap events with `occurred_at <= resolved_at`.
  If a new `knowledge.gap` event occurs after `resolved_at` for the same key, the
  gap becomes active/open again (prevents permanently hiding new customer
  demand); disposition row can be updated/replaced on next action. Dismissed and
  resolved both hide from default open list; linked records FAQ link. No fake
  local-only disappearance.
- API:
  - Extend `GET /api/knowledge-gaps?days=`: return only open gaps (events newer
    than any matching disposition or no disposition) with existing fields; counts
    reflect all events in window for open keys; optional? Keep default open-only
    so counts/empty states update. (Document response remains compatible plus
    maybe `disposition` omitted; no client breaking change.)
  - `PATCH /api/knowledge-gaps/disposition` (authenticated tenant user) body
    `{ normalizedQuestion: string (trimmed/normalized, no arbitrary length cap so stored identities remain actionable), locale: "es"|"en"|null,
    disposition: "resolved"|"dismissed"|"linked", knowledgeItemId?: uuid }`:
    - validate schema/zod; normalize/trim question server-side using same
      normalizer (or require exact normalized string from GET, still normalize for
      key); compute gap_key; reject empty/invalid locale;
    - `linked` requires `knowledgeItemId`; verify item exists for same tenant,
      `status='published'`, locale matches gap locale when locale present (422/404
      without cross-tenant leak); resolved/dismissed must not accept item id;
    - upsert disposition for tenant/gap_key with `resolved_by=auth.userId`,
      `resolved_at=now()` in transaction + audit write; handle audit failures like
      other containment? Standard mutation transaction writeAudit; no PII.
    - response `{ ok:true, disposition, linkedKnowledgeItemId? }`; 422 issues,
      404 for invalid/missing linked FAQ, 401 unauth.
  - No endpoint to list historical dispositions in phase 1 (out of scope).
- UI (`knowledge-screen.tsx` gaps view):
  - Keep “Usar como pregunta” flow unchanged.
  - Add per-gap actions with pending state per key: “Resolver” (resolved),
    “Descartar” (dismissed, maybe confirm), “Vincular a pregunta publicada” opens
    accessible dialog listing loaded `items` that are `status==='published'` and
    locale matches gap locale (if none, disabled + hint to publish/create first);
    SelectField/radio + confirm; submit PATCH via `api()` with session guard
    (`verifySessionBeforeWrite`), error Alert inline, notice on success, then
    reload gaps (and counts/empty state); pending disables actions for that gap;
    no optimistic disappearance before success.
  - Accessible labels include gap question; mobile responsive; ES/EN keys; link
    to Help anchor if needed (#242 later).
- Tests:
  - API unit for key/hash/parse; integration: tenant isolation (other tenant
    cannot resolve/link/see), validation errors, linked FAQ published/same
    tenant/locale, audit rows, open gap filtering, new events reopen gap, dup
    action update; retention test/doc.
  - E2E: resolve/dismiss/link success/errors, counts/empty update, existing use
    as question flow, session guard, mobile, ES/EN; full CI gate.

## Approval gate — approved 2026-12-31

Maintainer approved the contract above with these decisions:

- Counts for an open gap key include **all matching events in the window**.
- Dismissing a gap requires an explicit confirmation dialog before the API call.
- Null-locale gaps follow **Option A**: they may link to any published FAQ of the
  same tenant (the picker shows the FAQ locale); locale-specific gaps still
  require a matching locale.
- The Home dashboard summary 30-day knowledge-gap count is **synced** to use the
  same open-gap suppression rule in this issue (scope amendment).
- Disposition retention cleanup is implemented in `apps/api/scripts/retention.ts`
  and documented in `docs/operations/knowledge-gaps.md`.

## Scope amendment

Home summary (`GET /api/dashboard/summary`, `knowledgeGaps` metric) now excludes
suppressed gaps using the same disposition/reopen rules as `GET /knowledge-gaps`,
with integration coverage. This keeps Home and Knowledge → Unanswered questions
consistent after resolving, dismissing, or linking a gap.

## Out of scope

- Automatic FAQ generation/NLP/embeddings (#49), analytics dashboards (#70),
  reopening history UI, historical disposition listing, new analytics events.

## Acceptance criteria mapping

- [ ] Contract documented and approved before schema/API changes.
- [ ] Resolve/dismiss/link truthful with feedback; counts/empty states update.
- [ ] API tests tenant isolation/validation/audit; E2E actions/errors; CI green.
