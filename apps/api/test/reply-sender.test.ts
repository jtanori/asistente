import { describe, expect, it, vi } from "vitest";
import { WhatsAppApiError } from "@ab/whatsapp";
import type { Db } from "@ab/database";
import type { Logger } from "../src/logger.ts";
import type { Notifier } from "../src/services/notifier.ts";
import type { PipelineDeps } from "../src/services/pipeline-deps.ts";
import { sendOutbound } from "../src/services/reply-sender.ts";

function fakeDb(): Db {
  return {
    insert: () => ({ values: async () => undefined }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
  } as unknown as Db;
}

const logger: Logger = { info: () => {}, warn: () => {}, error: () => {} };

describe("sendOutbound error playbook", () => {
  it("adds an actionable Meta error action to alert.raised without secrets", async () => {
    const notify = vi.fn(async () => undefined);
    const deps = {
      db: fakeDb(),
      logger,
      notifier: { notify } as unknown as Notifier,
      wa: {
        sendText: async () => {
          throw new WhatsAppApiError("recipient not in allowed list", 400, 131030);
        },
        markAsRead: async () => undefined,
      },
    } as unknown as PipelineDeps;

    await sendOutbound(deps, {
      tenantId: "tenant-1",
      conversationId: "conv-1",
      to: "521555000000",
      text: "hola",
      sender: "assistant",
      phoneNumberId: "pn-1",
    });

    expect(notify).toHaveBeenCalledTimes(1);
    const [tenantId, type, entityId, payload] = notify.mock.calls[0] as unknown as [
      string,
      string,
      string,
      Record<string, unknown>,
    ];
    expect(tenantId).toBe("tenant-1");
    expect(type).toBe("alert.raised");
    expect(entityId).toMatch(/[0-9a-f-]{36}/);
    expect(payload.reason).toBe("send_failed");
    expect(payload.errorCode).toBe("400:131030");
    expect(payload.conversationId).toBe("conv-1");
    expect(String(payload.action)).toContain("allowlist");
    expect(JSON.stringify(payload)).not.toContain("token");
  });

  it("omits action for unknown error codes", async () => {
    const notify = vi.fn(async () => undefined);
    const deps = {
      db: fakeDb(),
      logger,
      notifier: { notify } as unknown as Notifier,
      wa: {
        sendText: async () => {
          throw new WhatsAppApiError("unexpected", 400, 999999);
        },
        markAsRead: async () => undefined,
      },
    } as unknown as PipelineDeps;

    await sendOutbound(deps, {
      tenantId: "tenant-1",
      conversationId: "conv-1",
      to: "521555000000",
      text: "hola",
      sender: "assistant",
      phoneNumberId: "pn-1",
    });

    const payload = (notify.mock.calls[0] as unknown as [unknown, unknown, unknown, Record<string, unknown>])[3];
    expect(payload.errorCode).toBe("400:999999");
    expect(payload).not.toHaveProperty("action");
  });
});
