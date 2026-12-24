import { describe, expect, it, vi } from "vitest";
import type { Db } from "@ab/database";
import type { Logger } from "../src/logger.ts";
import { Notifier } from "../src/services/notifier.ts";
import type { OwnerAlertsNotifier } from "../src/services/notifier.ts";

function fakeDb(inserted: Array<{ id: string }>): Db {
  const builder = {
    values: () => builder,
    onConflictDoNothing: () => builder,
    returning: async () => inserted,
  };
  return { insert: () => builder } as unknown as Db;
}

const logger: Logger = { info: () => {}, warn: () => {}, error: () => {} };

function makeNotifier(db: Db, notify: OwnerAlertsNotifier["notify"]) {
  return new Notifier({
    db,
    secret: "test-secret-0123456789",
    dashboardUrl: "http://localhost:3000",
    logger,
    ownerAlerts: { notify },
  });
}

describe("Notifier owner alerts", () => {
  it("notifies owner alerts only when the event row is newly inserted", async () => {
    const notify = vi.fn(async () => undefined);
    const notifier = makeNotifier(fakeDb([{ id: "event-1" }]), notify);

    await notifier.notify("tenant-1", "handoff.requested", "conv-1", {
      customerName: "María",
      reason: "explicit_escalation",
    });

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith("tenant-1", "handoff.requested", {
      customerName: "María",
      reason: "explicit_escalation",
    });

    const duplicate = makeNotifier(fakeDb([]), notify);
    await duplicate.notify("tenant-1", "handoff.requested", "conv-1", {
      customerName: "María",
    });
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("does not propagate owner alert failures to the caller", async () => {
    const notify = vi.fn(async () => {
      throw new Error("owner alert crashed");
    });
    const notifier = makeNotifier(fakeDb([{ id: "event-1" }]), notify);

    await expect(
      notifier.notify("tenant-1", "alert.raised", "msg-1", { reason: "send_failed" }),
    ).resolves.toBeUndefined();
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
