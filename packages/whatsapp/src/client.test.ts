import { describe, expect, it, vi } from "vitest";
import { normalizeWhatsAppRecipient, WhatsAppApiError, WhatsAppClient } from "./client.ts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("WhatsAppClient", () => {
  it("sends a text message and returns the provider message id", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return jsonResponse({ messages: [{ id: "wamid.NEW" }] });
    }) as unknown as typeof fetch;

    const client = new WhatsAppClient({ accessToken: "token-1", fetchImpl });
    const result = await client.sendText({
      phoneNumberId: "17841401234567890",
      to: "526381124471",
      body: "Hola",
    });

    const first = calls[0];
    expect(result).toEqual({ providerMessageId: "wamid.NEW" });
    expect(first?.url).toBe("https://graph.facebook.com/v21.0/17841401234567890/messages");
    expect(first?.init?.method).toBe("POST");
    const headers = (first?.init?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer token-1");
    expect(String(first?.init?.body)).toContain("Hola");
  });

  it("normalizes Mexican legacy 521 recipients to canonical 52 before sending", async () => {
    expect(normalizeWhatsAppRecipient("+52 1 638 128 1004")).toBe("+526381281004");
    expect(normalizeWhatsAppRecipient("5216381281004")).toBe("+526381281004");
    expect(normalizeWhatsAppRecipient("+1 555 649 3867")).toBe("+15556493867");
    expect(normalizeWhatsAppRecipient("")).toBe("");

    const bodies: string[] = [];
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      bodies.push(String(init?.body));
      return jsonResponse({ messages: [{ id: "wamid.MX" }] });
    }) as unknown as typeof fetch;
    const client = new WhatsAppClient({ accessToken: "t", fetchImpl });
    await client.sendText({ phoneNumberId: "1", to: "5216381281004", body: "Hola" });
    expect(JSON.parse(bodies[0] ?? "{}")).toMatchObject({ to: "+526381281004" });
  });

  it("throws WhatsAppApiError with a retryable 429", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ error: { message: "rate limited", code: 80004 } }, 429)) as unknown as typeof fetch;

    const client = new WhatsAppClient({ accessToken: "t", fetchImpl });

    await expect(
      client.sendText({ phoneNumberId: "1", to: "2", body: "hola" }),
    ).rejects.toThrow(WhatsAppApiError);

    try {
      await client.sendText({ phoneNumberId: "1", to: "2", body: "hola" });
      expect.unreachable("should have thrown");
    } catch (error) {
      const typed = error as WhatsAppApiError;
      expect(typed.status).toBe(429);
      expect(typed.code).toBe(80004);
      expect(typed.retryable).toBe(true);
    }
  });

  it("marks retryable only for 429 and 5xx", () => {
    expect(new WhatsAppApiError("x", 500, 1).retryable).toBe(true);
    expect(new WhatsAppApiError("x", 503, 1).retryable).toBe(true);
    expect(new WhatsAppApiError("x", 429, 1).retryable).toBe(true);
    expect(new WhatsAppApiError("x", 400, 1).retryable).toBe(false);
    expect(new WhatsAppApiError("x", 401, 1).retryable).toBe(false);
    expect(new WhatsAppApiError("x", 0, "network_error").retryable).toBe(false);
  });

  it("never throws from markAsRead", async () => {
    const fetchImpl = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;

    const client = new WhatsAppClient({ accessToken: "t", fetchImpl });
    await expect(
      client.markAsRead({ phoneNumberId: "1", messageId: "wamid.1" }),
    ).resolves.toBeUndefined();
  });

  it("omits the typing indicator unless both globally enabled and requested per call", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return jsonResponse({ success: true });
    }) as unknown as typeof fetch;

    const disabled = new WhatsAppClient({ accessToken: "t", fetchImpl });
    await disabled.markAsRead({
      phoneNumberId: "1",
      messageId: "wamid.1",
      typingIndicator: true,
    });
    expect(bodies[0]).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.1",
    });

    const enabled = new WhatsAppClient({
      accessToken: "t",
      fetchImpl,
      typingIndicatorEnabled: true,
    });
    await enabled.markAsRead({ phoneNumberId: "1", messageId: "wamid.2" });
    expect(bodies[1]).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.2",
    });
    await enabled.markAsRead({
      phoneNumberId: "1",
      messageId: "wamid.3",
      typingIndicator: true,
    });
    expect(bodies[2]).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.3",
      typing_indicator: { type: "text" },
    });
  });

  it("sends a template message with body parameters", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return jsonResponse({ messages: [{ id: "wamid.TEMPLATE" }] });
    }) as unknown as typeof fetch;

    const client = new WhatsAppClient({ accessToken: "token-1", fetchImpl });
    const result = await client.sendTemplate({
      phoneNumberId: "17841401234567890",
      to: "521555000000",
      templateName: "owner_alert",
      language: "es_MX",
      bodyParameters: ["Handoff pendiente", "Cliente - requiere atención"],
    });

    expect(result).toEqual({ providerMessageId: "wamid.TEMPLATE" });
    const call = calls[0];
    expect(call?.url).toBe("https://graph.facebook.com/v21.0/17841401234567890/messages");
    const body = JSON.parse(String(call?.init?.body)) as Record<string, unknown>;
    expect(body).toEqual({
      messaging_product: "whatsapp",
      to: "+521555000000",
      type: "template",
      template: {
        name: "owner_alert",
        language: { code: "es_MX" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: "Handoff pendiente" },
              { type: "text", text: "Cliente - requiere atención" },
            ],
          },
        ],
      },
    });
  });

  it("validates required template fields", async () => {
    const client = new WhatsAppClient({ accessToken: "t" });
    await expect(
      client.sendTemplate({
        phoneNumberId: "1",
        to: "2",
        templateName: "",
        language: "es",
        bodyParameters: [],
      }),
    ).rejects.toThrow(WhatsAppApiError);
  });

  it("rejects an empty response body id", async () => {
    const fetchImpl = (async () => jsonResponse({})) as unknown as typeof fetch;
    const client = new WhatsAppClient({ accessToken: "t", fetchImpl });

    await expect(
      client.sendText({ phoneNumberId: "1", to: "2", body: "hola" }),
    ).rejects.toThrow(WhatsAppApiError);
  });

  it("requires an access token", () => {
    expect(() => new WhatsAppClient({ accessToken: "" })).toThrow("accessToken");
  });
});
