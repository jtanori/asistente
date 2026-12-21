export interface InboundTextMessage {
  providerMessageId: string;
  phoneNumberId: string;
  from: string;
  customerName?: string;
  text: string;
  /** Unix seconds as sent by Meta. */
  timestamp: number;
}

export type MessageStatus = "sent" | "delivered" | "read" | "failed";

export interface StatusUpdate {
  providerMessageId: string;
  status: MessageStatus;
}

export interface ParsedWebhook {
  messages: InboundTextMessage[];
  statuses: StatusUpdate[];
}

const STATUS_VALUES: MessageStatus[] = ["sent", "delivered", "read", "failed"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Extracts inbound text messages and delivery status updates from Meta's
 * entry → changes → value shape. Non-text messages are ignored, never thrown.
 * phoneNumberId always comes from value.metadata.phone_number_id.
 */
export function parseWebhookPayload(body: unknown): ParsedWebhook {
  const messages: InboundTextMessage[] = [];
  const statuses: StatusUpdate[] = [];

  if (!isRecord(body)) return { messages, statuses };

  for (const entry of asArray(body.entry)) {
    if (!isRecord(entry)) continue;

    for (const change of asArray(entry.changes)) {
      if (!isRecord(change)) continue;

      const value = change.value;
      if (!isRecord(value)) continue;

      const metadata = isRecord(value.metadata) ? value.metadata : {};
      const phoneNumberId = asString(metadata.phone_number_id);

      const contactNames = new Map<string, string>();
      for (const contact of asArray(value.contacts)) {
        if (!isRecord(contact)) continue;
        const waId = asString(contact.wa_id);
        const profile = isRecord(contact.profile) ? contact.profile : {};
        const name = asString(profile.name);
        if (waId && name) contactNames.set(waId, name);
      }

      for (const message of asArray(value.messages)) {
        if (!isRecord(message)) continue;
        if (message.type !== "text") continue;

        const providerMessageId = asString(message.id);
        const from = asString(message.from);
        const text = isRecord(message.text) ? asString(message.text.body) : "";

        // Without a phone_number_id the tenant cannot be resolved, so drop it.
        if (!providerMessageId || !from || !text || !phoneNumberId) continue;

        const rawTimestamp = Number(message.timestamp);
        const customerName = contactNames.get(from);

        messages.push({
          providerMessageId,
          phoneNumberId,
          from,
          ...(customerName ? { customerName } : {}),
          text,
          timestamp: Number.isFinite(rawTimestamp) ? rawTimestamp : 0,
        });
      }

      for (const status of asArray(value.statuses)) {
        if (!isRecord(status)) continue;

        const providerMessageId = asString(status.id);
        const value_ = status.status;
        if (!providerMessageId || typeof value_ !== "string") continue;
        if (!STATUS_VALUES.includes(value_ as MessageStatus)) continue;

        statuses.push({
          providerMessageId,
          status: value_ as MessageStatus,
        });
      }
    }
  }

  return { messages, statuses };
}
