import { describe, expect, it } from "vitest";
import { parseWebhookPayload } from "./parse.ts";

const META_WEBHOOK = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: "1029384756102938",
      changes: [
        {
          value: {
            messaging_product: "whatsapp",
            metadata: {
              display_phone_number: "526381002233",
              phone_number_id: "17841401234567890",
            },
            contacts: [
              { profile: { name: "Ana Sofía Ruiz" }, wa_id: "526381124471" },
            ],
            messages: [
              {
                from: "526381124471",
                id: "wamid.ABC123",
                timestamp: "1772431200",
                type: "text",
                text: { body: "¿A qué hora es el check-in?" },
              },
              {
                from: "526381124471",
                id: "wamid.IMAGE1",
                timestamp: "1772431201",
                type: "image",
                media: { id: "media-id-1", mime_type: "image/jpeg" },
              },
            ],
            statuses: [
              {
                id: "wamid.ABC123",
                status: "delivered",
                timestamp: "1772431210",
                recipient_id: "526381124471",
              },
              { id: "wamid.GONE", status: "deleted", timestamp: "1772431211" },
            ],
          },
          field: "messages",
        },
      ],
    },
  ],
};

describe("parseWebhookPayload", () => {
  it("extracts the inbound text message with its tenant phone_number_id", () => {
    const { messages, statuses } = parseWebhookPayload(META_WEBHOOK);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toEqual({
      providerMessageId: "wamid.ABC123",
      phoneNumberId: "17841401234567890",
      from: "526381124471",
      customerName: "Ana Sofía Ruiz",
      text: "¿A qué hora es el check-in?",
      timestamp: 1772431200,
    });
    expect(statuses).toEqual([{ providerMessageId: "wamid.ABC123", status: "delivered" }]);
  });

  it("ignores non-text messages without throwing", () => {
    const imageOnly = structuredClone(META_WEBHOOK);
    const value = (imageOnly.entry[0]?.changes[0]?.value ?? {}) as Record<string, unknown>;
    const originalMessages = Array.isArray(value.messages) ? value.messages : [];
    value.messages = [originalMessages[1]];
    value.statuses = [];

    const { messages, statuses } = parseWebhookPayload(imageOnly);
    expect(messages).toEqual([]);
    expect(statuses).toEqual([]);
  });

  it("drops messages that have no phone_number_id", () => {
    const withoutMetadata = structuredClone(META_WEBHOOK);
    const value = (withoutMetadata.entry[0]?.changes[0]?.value ?? {}) as Record<string, unknown>;
    delete value.metadata;

    expect(parseWebhookPayload(withoutMetadata).messages).toEqual([]);
  });

  it("returns empty results for malformed payloads", () => {
    expect(parseWebhookPayload(null)).toEqual({ messages: [], statuses: [] });
    expect(parseWebhookPayload(undefined)).toEqual({ messages: [], statuses: [] });
    expect(parseWebhookPayload("nope")).toEqual({ messages: [], statuses: [] });
    expect(parseWebhookPayload({})).toEqual({ messages: [], statuses: [] });
    expect(parseWebhookPayload({ entry: "not-an-array" })).toEqual({
      messages: [],
      statuses: [],
    });
  });

  it("handles multiple entries and changes", () => {
    const multi = {
      entry: [
        META_WEBHOOK.entry[0],
        {
          id: "second",
          changes: [
            {
              value: {
                metadata: { phone_number_id: "999" },
                messages: [
                  {
                    from: "521",
                    id: "wamid.2",
                    timestamp: "1772431300",
                    type: "text",
                    text: { body: "hello" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const { messages } = parseWebhookPayload(multi);
    expect(messages).toHaveLength(2);
    expect(messages[1]?.phoneNumberId).toBe("999");
    expect(messages[1]?.customerName).toBeUndefined();
  });
});
