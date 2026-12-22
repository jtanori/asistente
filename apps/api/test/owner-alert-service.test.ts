import { describe, expect, it, vi } from "vitest";
import { WhatsAppApiError } from "@ab/whatsapp";
import type { Db } from "@ab/database";
import type { Logger } from "../src/logger.ts";
import type { ConfigService } from "../src/services/config-service.ts";
import {
  buildOwnerAlertMessage,
  OwnerAlertService,
} from "../src/services/owner-alert-service.ts";
import type { WaGateway } from "../src/services/pipeline-deps.ts";

const channelDb = {
  select: () => ({
    from: () => ({
      where: () => ({
        orderBy: () => ({
          limit: async () => [{ phoneNumberId: "pn-1" }],
        }),
      }),
    }),
  }),
} as unknown as Db;

function enabledConfig(language = "es") {
  return {
    notifications: {
      ownerAlerts: {
        enabled: true,
        phone: "+521555000000",
        templateName: "owner_alert",
        templateLanguage: language,
      },
    },
  };
}

function configServiceFor(config: unknown): ConfigService {
  return { getPublishedConfig: async () => config } as unknown as ConfigService;
}

function fakeLogger() {
  const info = vi.fn();
  const warn = vi.fn();
  const error = vi.fn();
  const logger: Logger = { info, warn, error };
  return { logger, info, warn, error };
}

function fakeWa(sendTemplate?: WaGateway["sendTemplate"]): WaGateway {
  return {
    sendText: async () => ({ providerMessageId: "wamid.TEXT" }),
    markAsRead: async () => undefined,
    ...(sendTemplate ? { sendTemplate } : {}),
  };
}

describe("buildOwnerAlertMessage", () => {
  it("builds localized handoff and lead summaries without phone numbers", () => {
    expect(
      buildOwnerAlertMessage("handoff.requested", "es_MX", {
        customerName: "María",
        reason: "explicit_escalation",
      }),
    ).toEqual({
      label: "Handoff pendiente",
      detail: "María - explicit_escalation",
    });

    expect(
      buildOwnerAlertMessage("lead.created", "en", {
        customerName: "John",
        missingFields: ["date", "partySize"],
      }),
    ).toEqual({
      label: "New lead",
      detail: "John - missing: date, partySize",
    });
  });

  it("collapses whitespace in customer names before using them as template parameters", () => {
    expect(
      buildOwnerAlertMessage("handoff.requested", "es", {
        customerName: "María\n  Pérez\t",
        reason: "explicit_escalation",
      }),
    ).toEqual({
      label: "Handoff pendiente",
      detail: "María Pérez - explicit_escalation",
    });
  });

  it("builds an actionable alert summary", () => {
    expect(
      buildOwnerAlertMessage("alert.raised", "es", {
        reason: "send_failed",
        errorCode: "400:131030",
        action: "Add it to the allowlist",
      }),
    ).toEqual({
      label: "Alerta",
      detail: "send_failed - 400:131030 - Add it to the allowlist",
    });
  });
});

describe("OwnerAlertService", () => {
  it("sends a template to the authorized owner phone without the leading plus", async () => {
    const sendTemplate = vi.fn(async () => ({ providerMessageId: "wamid.OWNER" }));
    const { logger, info } = fakeLogger();
    const service = new OwnerAlertService({
      db: channelDb,
      configService: configServiceFor(enabledConfig()),
      wa: fakeWa(sendTemplate),
      logger,
    });

    await service.notify("tenant-1", "handoff.requested", {
      customerName: "María",
      reason: "explicit_escalation",
    });

    expect(sendTemplate).toHaveBeenCalledWith({
      phoneNumberId: "pn-1",
      to: "521555000000",
      templateName: "owner_alert",
      language: "es",
      bodyParameters: ["Handoff pendiente", "María - explicit_escalation"],
    });
    expect(info).toHaveBeenCalledWith(
      { tenantId: "tenant-1", type: "handoff.requested", status: "sent" },
      "owner_alert.sent",
    );
  });

  it("does nothing when owner alerts are disabled or missing", async () => {
    const sendTemplate = vi.fn(async () => ({ providerMessageId: "wamid.OWNER" }));
    const { logger } = fakeLogger();
    const service = new OwnerAlertService({
      db: channelDb,
      configService: configServiceFor({ notifications: {} }),
      wa: fakeWa(sendTemplate),
      logger,
    });

    await service.notify("tenant-1", "handoff.requested", {});
    expect(sendTemplate).not.toHaveBeenCalled();
  });

  it("logs a failure without throwing or leaking the phone when Meta fails", async () => {
    const sendTemplate = vi.fn(async () => {
      throw new WhatsAppApiError("not in allowlist", 400, 131030);
    });
    const { logger, warn } = fakeLogger();
    const service = new OwnerAlertService({
      db: channelDb,
      configService: configServiceFor(enabledConfig("en")),
      wa: fakeWa(sendTemplate),
      logger,
    });

    await expect(
      service.notify("tenant-1", "alert.raised", { reason: "send_failed" }),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      { tenantId: "tenant-1", type: "alert.raised", status: "failed", errorCode: "400:131030" },
      "owner_alert.failed",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("521555000000");
  });

  it("logs and skips when the gateway lacks template support or the tenant has no channel", async () => {
    const { logger, warn } = fakeLogger();
    const noSender = new OwnerAlertService({
      db: channelDb,
      configService: configServiceFor(enabledConfig()),
      wa: fakeWa(undefined),
      logger,
    });
    await noSender.notify("tenant-1", "lead.created", {});
    expect(warn).toHaveBeenCalledWith(
      { tenantId: "tenant-1", type: "lead.created", status: "no_sender" },
      "owner_alert.skipped",
    );

    const noChannelDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            orderBy: () => ({ limit: async () => [] }),
          }),
        }),
      }),
    } as unknown as Db;
    const sendTemplate = vi.fn(async () => ({ providerMessageId: "wamid.OWNER" }));
    const noChannel = new OwnerAlertService({
      db: noChannelDb,
      configService: configServiceFor(enabledConfig()),
      wa: fakeWa(sendTemplate),
      logger,
    });
    await noChannel.notify("tenant-1", "lead.created", {});
    expect(sendTemplate).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      { tenantId: "tenant-1", type: "lead.created", status: "no_channel" },
      "owner_alert.failed",
    );
  });
});
