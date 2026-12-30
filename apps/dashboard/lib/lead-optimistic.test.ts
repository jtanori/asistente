import { describe, expect, it } from "vitest";
import {
  applyOptimisticLeadUpdate,
  optimisticStatusForUpdate,
} from "./lead-optimistic";
import type { Lead } from "./types";

function lead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "lead-1",
    status: "new",
    payload: {},
    createdAt: "2026-12-21T12:00:00.000Z",
    contactName: "María",
    phone: "+5215550000001",
    ...overrides,
  };
}

describe("optimistic lead updates", () => {
  it("maps staff actions to the same server statuses", () => {
    expect(optimisticStatusForUpdate({ leadId: "lead-1", action: "confirm" })).toBe("converted");
    expect(optimisticStatusForUpdate({ leadId: "lead-1", action: "decline" })).toBe("lost");
    expect(optimisticStatusForUpdate({ leadId: "lead-1", action: "propose_time" })).toBe("contacted");
    expect(optimisticStatusForUpdate({ leadId: "lead-1", status: "contacted" })).toBe("contacted");
  });

  it("updates only the target lead and preserves other leads and history", () => {
    const original = [
      lead({ id: "lead-1" }),
      lead({ id: "lead-2", status: "contacted", statusHistory: [{ action: "old" }] }),
    ];
    const updated = applyOptimisticLeadUpdate(original, {
      leadId: "lead-1",
      action: "propose_time",
      proposedTime: "20:30",
    });
    expect(updated[0]?.status).toBe("contacted");
    expect(updated[1]).toEqual(original[1]);
    expect(updated[0]?.statusHistory).toBeUndefined();
    expect(original[0]?.status).toBe("new");
  });

  it("overlays proposed time only when a reservation exists", () => {
    const withReservation = lead({
      id: "lead-1",
      reservation: {
        name: "María",
        date: "2026-12-25",
        time: "20:00",
        partySize: 4,
        service: "Cena",
        area: null,
        notes: null,
        proposedTime: null,
        complete: true,
      },
    });
    const updated = applyOptimisticLeadUpdate([withReservation], {
      leadId: "lead-1",
      action: "propose_time",
      proposedTime: "20:30",
    });
    expect(updated[0]?.reservation?.proposedTime).toBe("20:30");
    expect(updated[0]?.status).toBe("contacted");
    const noReservation = applyOptimisticLeadUpdate([lead()], {
      leadId: "lead-1",
      action: "propose_time",
      proposedTime: "20:30",
    });
    expect(noReservation[0]?.reservation).toBeUndefined();
  });
});
