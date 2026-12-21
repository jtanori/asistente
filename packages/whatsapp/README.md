# @ab/whatsapp

Boundary to the Meta WhatsApp Cloud API.

Public API:
- `verifySignature(rawBody, header, appSecret)` — constant-time HMAC-SHA256 check
  of `x-hub-signature-256`; rejects malformed headers without throwing.
- `parseWebhookPayload(body)` — extracts inbound text messages and status updates
  from Meta's entry→changes→value shape; non-text messages are ignored.
- `WhatsAppClient` — `sendText()` (10s timeout, retries only on 429/5xx) and
  best-effort `markAsRead()`; throws `WhatsAppApiError` with `retryable`.

Tenant resolution always uses `value.metadata.phone_number_id`.
