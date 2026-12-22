import { WhatsAppApiError } from "@ab/whatsapp";
import type { Db } from "@ab/database";
import type { Logger } from "../logger.ts";
import type { ConfigService } from "./config-service.ts";
import type { NotifierEventType } from "./notifier.ts";
import type { WaGateway } from "./pipeline-deps.ts";
import { resolveChannelPhoneNumber } from "./reply-sender.ts";

export interface OwnerAlertDeps {
  db: Db;
  configService: ConfigService;
  wa: WaGateway;
  logger: Logger;
}

function textField(summary: Record<string, unknown>, key: string): string | undefined {
  const value = summary[key];
  if (typeof value !== "string") return undefined;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function listField(summary: Record<string, unknown>, key: string): string[] {
  const value = summary[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function buildOwnerAlertMessage(
  type: NotifierEventType,
  templateLanguage: string,
  summary: Record<string, unknown>,
): { label: string; detail: string } {
  const english = templateLanguage.toLowerCase().startsWith("en");
  const customerName = textField(summary, "customerName") ?? (english ? "Customer" : "Cliente");

  if (type === "handoff.requested") {
    const reason = textField(summary, "reason") ?? (english ? "needs attention" : "requiere atención");
    return {
      label: english ? "Handoff pending" : "Handoff pendiente",
      detail: `${customerName} - ${reason}`,
    };
  }

  if (type === "lead.created") {
    const missing = listField(summary, "missingFields");
    const missingText = missing.length
      ? `${english ? "missing" : "faltan"}: ${missing.join(", ")}`
      : "";
    return {
      label: english ? "New lead" : "Nuevo lead",
      detail: missingText ? `${customerName} - ${missingText}` : customerName,
    };
  }

  const detailParts = [
    textField(summary, "reason"),
    textField(summary, "errorCode"),
    textField(summary, "action"),
  ].filter((part): part is string => Boolean(part));
  return {
    label: english ? "Alert" : "Alerta",
    detail: detailParts.join(" - ") || (english ? "Check the dashboard" : "Revisar el panel"),
  };
}

/**
 * Best-effort WhatsApp notification to the tenant's configured owner phone.
 * Never throws into the pipeline and never logs phone numbers or secrets.
 */
export class OwnerAlertService {
  private readonly deps: OwnerAlertDeps;

  constructor(deps: OwnerAlertDeps) {
    this.deps = deps;
  }

  async notify(
    tenantId: string,
    type: NotifierEventType,
    summary: Record<string, unknown>,
  ): Promise<void> {
    try {
      const config = await this.deps.configService.getPublishedConfig(tenantId);
      const ownerAlerts = config?.notifications.ownerAlerts;
      if (
        !ownerAlerts?.enabled ||
        !ownerAlerts.phone ||
        !ownerAlerts.templateName ||
        !ownerAlerts.templateLanguage
      ) {
        return;
      }

      if (typeof this.deps.wa.sendTemplate !== "function") {
        this.deps.logger.warn({ tenantId, type, status: "no_sender" }, "owner_alert.skipped");
        return;
      }

      const phoneNumberId = await resolveChannelPhoneNumber(this.deps.db, tenantId);
      if (!phoneNumberId) {
        this.deps.logger.warn({ tenantId, type, status: "no_channel" }, "owner_alert.failed");
        return;
      }

      const { label, detail } = buildOwnerAlertMessage(
        type,
        ownerAlerts.templateLanguage,
        summary,
      );

      try {
        await this.deps.wa.sendTemplate({
          phoneNumberId,
          to: ownerAlerts.phone.replace(/^\+/, ""),
          templateName: ownerAlerts.templateName,
          language: ownerAlerts.templateLanguage,
          bodyParameters: [label, detail],
        });
        this.deps.logger.info({ tenantId, type, status: "sent" }, "owner_alert.sent");
      } catch (error) {
        const errorCode =
          error instanceof WhatsAppApiError ? `${error.status}:${error.code}` : "unknown_error";
        this.deps.logger.warn(
          { tenantId, type, status: "failed", errorCode },
          "owner_alert.failed",
        );
      }
    } catch (error) {
      this.deps.logger.warn({ err: error, tenantId, type, status: "failed" }, "owner_alert.failed");
    }
  }
}
