import { describe, expect, it } from "vitest";
import {
  HEALTH_ALERT_TEXT_MAX,
  computeHealthStatus,
  sanitizeAlert,
  type HealthStatusInput,
} from "../src/services/dashboard-health-service.ts";

function input(overrides: Partial<HealthStatusInput> = {}): HealthStatusInput {
  return {
    database: { ok: true },
    whatsapp: { configured: true, active: true },
    llm: { mode: "live" },
    pending: { handoffs: 0, humanOwned: 0 },
    recentFailure: false,
    ...overrides,
  };
}

describe("computeHealthStatus", () => {
  it("is operational with an active channel, live LLM and no pending work", () => {
    expect(computeHealthStatus(input())).toEqual({ status: "operational", reasons: [] });
  });

  it("marks recent failures as attention", () => {
    expect(computeHealthStatus(input({ recentFailure: true }))).toEqual({
      status: "attention",
      reasons: ["recent_failure"],
    });
  });

  it("marks offline LLM as attention", () => {
    expect(computeHealthStatus(input({ llm: { mode: "offline" } }))).toEqual({
      status: "attention",
      reasons: ["llm_offline"],
    });
  });

  it("marks waiting handoffs as attention but not conversations owned by a person", () => {
    expect(computeHealthStatus(input({ pending: { handoffs: 2, humanOwned: 0 } }))).toEqual({
      status: "attention",
      reasons: ["pending_handoffs"],
    });
    expect(computeHealthStatus(input({ pending: { handoffs: 0, humanOwned: 3 } }))).toEqual({
      status: "operational",
      reasons: [],
    });
  });

  it("returns attention reasons in stable order", () => {
    expect(
      computeHealthStatus(
        input({
          recentFailure: true,
          llm: { mode: "offline" },
          pending: { handoffs: 1, humanOwned: 1 },
        }),
      ),
    ).toEqual({
      status: "attention",
      reasons: ["recent_failure", "llm_offline", "pending_handoffs"],
    });
  });

  it("is disconnected when the channel is inactive or missing", () => {
    expect(
      computeHealthStatus(input({ whatsapp: { configured: true, active: false } })),
    ).toEqual({ status: "disconnected", reasons: ["channel_inactive"] });
    expect(
      computeHealthStatus(input({ whatsapp: { configured: false, active: false } })),
    ).toEqual({ status: "disconnected", reasons: ["channel_missing"] });
  });

  it("is disconnected when the database is unavailable", () => {
    expect(computeHealthStatus(input({ database: { ok: false } }))).toEqual({
      status: "disconnected",
      reasons: ["database_unavailable"],
    });
  });

  it("prefers disconnected over attention reasons", () => {
    expect(
      computeHealthStatus(
        input({
          recentFailure: true,
          llm: { mode: "offline" },
          pending: { handoffs: 2, humanOwned: 0 },
          whatsapp: { configured: true, active: false },
        }),
      ),
    ).toEqual({ status: "disconnected", reasons: ["channel_inactive"] });
  });
});

describe("sanitizeAlert", () => {
  const occurredAt = new Date("2026-12-23T12:00:00.000Z");

  it("keeps only whitelisted fields and drops customer/PII keys", () => {
    const alert = sanitizeAlert(
      {
        reason: "send_failed",
        errorCode: "400:131030",
        action: "Revisa la lista de destinatarios permitidos en Meta.",
        customerName: "Cliente Secreto",
        phone: "+5219999999999",
        conversationId: "conv-secret",
        payload: { secret: "x" },
      },
      occurredAt,
    );

    expect(alert).toEqual({
      reason: "send_failed",
      errorCode: "400:131030",
      action: "Revisa la lista de destinatarios permitidos en Meta.",
      occurredAt: "2026-12-23T12:00:00.000Z",
    });
    const serialized = JSON.stringify(alert);
    expect(serialized).not.toContain("Cliente Secreto");
    expect(serialized).not.toContain("+5219999999999");
    expect(serialized).not.toContain("conv-secret");
    expect(serialized).not.toContain("payload");
  });

  it("supports alerts without errorCode/action and falls back to an unknown reason", () => {
    expect(sanitizeAlert({}, occurredAt)).toEqual({
      reason: "unknown",
      occurredAt: "2026-12-23T12:00:00.000Z",
    });
    expect(sanitizeAlert({ reason: "reply_failed" }, occurredAt.toISOString())).toEqual({
      reason: "reply_failed",
      occurredAt: "2026-12-23T12:00:00.000Z",
    });
  });

  it("truncates long strings and ignores non-string values", () => {
    const alert = sanitizeAlert(
      {
        reason: `reason-${"x".repeat(300)}`,
        errorCode: 400,
        action: { text: "no-string" },
      },
      occurredAt,
    );
    expect(alert?.reason).toHaveLength(HEALTH_ALERT_TEXT_MAX);
    expect(alert?.errorCode).toBeUndefined();
    expect(alert?.action).toBeUndefined();
  });

  it("returns null when occurredAt is missing or invalid", () => {
    expect(sanitizeAlert({ reason: "send_failed" }, null)).toBeNull();
    expect(sanitizeAlert({ reason: "send_failed" }, "not-a-date")).toBeNull();
  });
});
