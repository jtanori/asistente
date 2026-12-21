import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { events } from "@ab/database";
import type { Db } from "@ab/database";
import type { Logger } from "../logger.ts";

export type NotifierEventType = "handoff.requested" | "lead.created" | "alert.raised";

export interface NotifierDeps {
  db: Db;
  secret: string;
  webhookUrl?: string | undefined;
  dashboardUrl: string;
  logger: Logger;
  fetchImpl?: typeof fetch;
}

/**
 * Signed outbound webhooks. Payloads carry references and summaries only —
 * never raw message bodies, never secrets.
 */
export class Notifier {
  private readonly db: Db;
  private readonly secret: string;
  private readonly webhookUrl: string | undefined;
  private readonly dashboardUrl: string;
  private readonly logger: Logger;
  private readonly fetchImpl: typeof fetch;

  constructor(deps: NotifierDeps) {
    this.db = deps.db;
    this.secret = deps.secret;
    this.webhookUrl = deps.webhookUrl;
    this.dashboardUrl = deps.dashboardUrl;
    this.logger = deps.logger;
    this.fetchImpl = deps.fetchImpl ?? fetch;
  }

  async notify(
    tenantId: string,
    type: NotifierEventType,
    entityId: string,
    summary: Record<string, unknown>,
  ): Promise<void> {
    const eventKey = `${type}:${entityId}`;
    const body = JSON.stringify({
      type,
      eventKey,
      entityId,
      occurredAt: new Date().toISOString(),
      dashboardUrl: this.dashboardUrl,
      ...summary,
    });

    let status: "delivered" | "failed" = "failed";
    let error: string | null = null;

    if (!this.webhookUrl) {
      error = "webhook_not_configured";
    } else {
      try {
        const signature = createHmac("sha256", this.secret).update(body).digest("hex");
        const response = await this.fetchImpl(this.webhookUrl, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-ab-signature": `sha256=${signature}`,
          },
          body,
          signal: AbortSignal.timeout(8_000),
        });
        if (response.ok) {
          status = "delivered";
        } else {
          error = `http_${response.status}`;
        }
      } catch (cause) {
        error = cause instanceof Error ? cause.name : "error";
      }
    }

    try {
      await this.db
        .insert(events)
        .values({
          tenantId,
          eventKey,
          type,
          payload: { ...summary, deliveryStatus: status, deliveryError: error },
        })
        .onConflictDoNothing({ target: events.eventKey });
    } catch (cause) {
      this.logger.error({ err: cause, eventKey }, "could not record event");
      return;
    }

    this.logger.info({ eventKey, status }, "event recorded");
  }
}
