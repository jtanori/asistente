# ADR-002: Inbox pattern for inbound durability

- **Status:** accepted (implemented)
- **Date:** 2026-12-21

## Context

The webhook used to ACK Meta with 200 and then process with `void … .catch(log)`.
A crash between the ACK and completion lost the customer message permanently —
and because we always answered 200, Meta never retried it. The audit ranked this
the top software blocker (B6).

## Decision

Split the inbound path into a **durable half** and a **recoverable half**.

1. `InboundIngestService.ingestInbound()` — tenant resolution from
   `metadata.phone_number_id`, contact upsert, open-conversation find/create, and
   the message insert with `ON CONFLICT (provider_id) DO NOTHING`. Pure database
   writes. The webhook **awaits** this before returning 200.
2. `MessageProcessor.processInboundMessage()` — classify, lead capture, grounded
   reply, handoff decisions. Runs after the ACK (it calls the configured LLM
   provider and WhatsApp).
3. `sweepStuckMessages()` — on boot and every 60s, re-enters the processor for
   inbound rows that never finished.

## Idempotency

- **Claim:** `UPDATE messages SET status='processing' WHERE id=$1 AND
  processed_at IS NULL AND (status='received' OR (status='processing' AND
  created_at < now()-5min)) RETURNING id`. Zero rows → someone else owns it → stop.
- **Finish:** stamp `processed_at = now()` and restore `status='received'`
  (never clobbering a `failed` status set by an error path).
- A row that crashed before the claim stays `received`; one that crashed during
  processing stays `processing`. Both are picked up by the sweeper with different
  age windows (60s / 5min) so a slow-but-live run is never stolen.

## Consequences

- Exactly one reply per inbound row — proven by
  `apps/api/test/inbox.integration.test.ts` (persist → skip processor → sweep →
  one reply; second sweep is a no-op; concurrent double-entry → one reply).
- Outbound rows stuck in `processing` are **not** re-sent (re-sending risks a
  duplicate message to a real customer); they are surfaced as failures instead.
- Single-instance: the sweeper runs in this process. Running two API instances
  would still be safe (the claim is a row lock) but would double the sweep load;
  that is acceptable and not worth coordination infrastructure today.

## Addendum — 24-hour service window (C2)

Automated replies are **in-window by construction**: they are generated from a
customer message that arrived within the last 24 hours, so the reply goes out
immediately.

Staff replies are guarded explicitly in `sendStaffMessage`: if the last inbound
message is older than 24h the send is refused with `409 outside_service_window`
(and a bilingual explanation) **before** any outbound row is created or any
WhatsApp call is made — the staff member is told up front instead of receiving
Meta's rejection after the fact.

**Accepted behaviour:** the sweeper (B6) can recover an inbound row that crashed
more than 24h ago; the resulting automated reply will be rejected by WhatsApp and
recorded as `reply.failed` with an `[ALERT]` line. That is deliberate — a lost
message must surface as a visible failure, never as silence.
