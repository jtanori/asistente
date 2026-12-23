export interface WhatsAppClientOptions {
  accessToken: string;
  /** Meta Graph API version, e.g. "v21.0". */
  apiVersion?: string;
  baseUrl?: string;
  timeoutMs?: number;
  /** Include the Cloud API typing indicator with the read receipt (best effort). */
  typingIndicatorEnabled?: boolean;
  fetchImpl?: typeof fetch;
}

export interface SendTextInput {
  phoneNumberId: string;
  to: string;
  body: string;
}

export interface SendTextResult {
  providerMessageId: string;
}

export interface SendTemplateInput {
  phoneNumberId: string;
  to: string;
  templateName: string;
  language: string;
  bodyParameters: string[];
}

export type SendTemplateResult = SendTextResult;

/**
 * Cloud API accepts digits without "+". Mexican WhatsApp inbound `from` / wa_id
 * values may carry the legacy mobile "1" (521 + 10 digits), while the canonical
 * E.164 recipient used by Cloud API and test-number allowlists is 52 + 10 digits.
 */
export function normalizeWhatsAppRecipient(value: string): string {
  const digits = value.replace(/\D/g, "");
  const canonical = /^521\d{10}$/.test(digits) ? `52${digits.slice(3)}` : digits;
  return canonical.length > 0 ? `+${canonical}` : "";
}

interface GraphErrorBody {
  error?: { message?: string; code?: number | string };
}

interface SendMessageBody {
  messages?: Array<{ id?: string }>;
}

export class WhatsAppApiError extends Error {
  readonly status: number;
  readonly code: number | string;

  constructor(message: string, status: number, code: number | string) {
    super(message);
    this.name = "WhatsAppApiError";
    this.status = status;
    this.code = code;
  }

  /** Only 429 and 5xx are worth retrying automatically. */
  get retryable(): boolean {
    return this.status === 429 || (this.status >= 500 && this.status <= 599);
  }
}

const DEFAULT_API_VERSION = "v21.0";
const DEFAULT_BASE_URL = "https://graph.facebook.com";
const DEFAULT_TIMEOUT_MS = 10_000;

export class WhatsAppClient {
  private readonly accessToken: string;
  private readonly apiVersion: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly typingIndicatorEnabled: boolean;
  private readonly fetchImpl: typeof fetch;

  constructor(options: WhatsAppClientOptions) {
    if (!options.accessToken) {
      throw new Error("WhatsAppClient requires an accessToken");
    }
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.typingIndicatorEnabled = options.typingIndicatorEnabled ?? false;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async sendText(input: SendTextInput): Promise<SendTextResult> {
    const { phoneNumberId, to, body } = input;
    const recipient = normalizeWhatsAppRecipient(to);
    if (!phoneNumberId || !recipient || !body) {
      throw new WhatsAppApiError("phoneNumberId, to and body are required", 0, "invalid_request");
    }

    const data = await this.request<SendMessageBody>(`/${phoneNumberId}/messages`, {
      messaging_product: "whatsapp",
      type: "text",
      to: recipient,
      text: { preview_url: false, body },
    });

    const providerMessageId = data.messages?.[0]?.id;
    if (!providerMessageId) {
      throw new WhatsAppApiError("Missing message id in WhatsApp response", 0, "invalid_response");
    }

    return { providerMessageId };
  }

  async sendTemplate(input: SendTemplateInput): Promise<SendTemplateResult> {
    const { phoneNumberId, to, templateName, language, bodyParameters } = input;
    const recipient = normalizeWhatsAppRecipient(to);
    if (!phoneNumberId || !recipient || !templateName || !language) {
      throw new WhatsAppApiError(
        "phoneNumberId, to, templateName and language are required",
        0,
        "invalid_request",
      );
    }

    const components =
      bodyParameters.length > 0
        ? [
            {
              type: "body",
              parameters: bodyParameters.map((text) => ({ type: "text", text })),
            },
          ]
        : [];

    const data = await this.request<SendMessageBody>(`/${phoneNumberId}/messages`, {
      messaging_product: "whatsapp",
      to: recipient,
      type: "template",
      template: {
        name: templateName,
        language: { code: language },
        ...(components.length > 0 ? { components } : {}),
      },
    });

    const providerMessageId = data.messages?.[0]?.id;
    if (!providerMessageId) {
      throw new WhatsAppApiError("Missing message id in WhatsApp response", 0, "invalid_response");
    }

    return { providerMessageId };
  }

  /** Best effort: never throws, delivery of the receipt is optional. */
  async markAsRead(input: {
    phoneNumberId: string;
    messageId: string;
    typingIndicator?: boolean;
  }): Promise<void> {
    try {
      const showTyping = this.typingIndicatorEnabled && input.typingIndicator === true;
      await this.request(`/${input.phoneNumberId}/messages`, {
        messaging_product: "whatsapp",
        status: "read",
        message_id: input.messageId,
        ...(showTyping ? { typing_indicator: { type: "text" } } : {}),
      });
    } catch {
      // intentionally ignored
    }
  }

  private async request<T>(path: string, payload: unknown): Promise<T> {
    const url = `${this.baseUrl}/${this.apiVersion}${path}`;

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.accessToken}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "network error";
      throw new WhatsAppApiError(message, 0, "network_error");
    }

    const data = (await response.json().catch(() => undefined)) as
      | (GraphErrorBody & Record<string, unknown>)
      | undefined;

    if (!response.ok) {
      throw new WhatsAppApiError(
        data?.error?.message ?? `WhatsApp API error ${response.status}`,
        response.status,
        data?.error?.code ?? response.status,
      );
    }

    return data as T;
  }
}
