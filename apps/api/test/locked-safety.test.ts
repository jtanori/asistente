import { describe, expect, it } from "vitest";
import type { TenantConfig } from "@ab/config";
import { SAFETY_HANDOFF_NOTICE, SAFETY_NO_HANDOFF_NOTICE } from "../src/copy.ts";
import {
  applyLockedSafetyToTurn,
  lockedSafetyTurnFromText,
} from "../src/services/locked-safety.ts";
import { publishedConfigFixture } from "./factories.ts";

function config(overrides: Partial<TenantConfig> = {}): TenantConfig {
  return { ...publishedConfigFixture(), ...overrides } as TenantConfig;
}

const HANDOFF_CONFIG = config({
  modules: { ...config().modules, humanHandoff: true },
  handoff: {
    enabled: true,
    businessHoursOnly: false,
    notifyWebhookUrl: "https://hooks.example.test/handoff",
  },
});

describe("locked safety service", () => {
  it("builds deterministic rule-specific replies with handoff enabled", () => {
    const result = lockedSafetyTurnFromText("Tengo alergia a los cacahuates", HANDOFF_CONFIG);
    expect(result).toMatchObject({
      ruleId: "allergies",
      turn: {
        language: "es",
        intent: "escalation_request",
        answerType: "decline",
        explicitEscalation: true,
        needsHuman: true,
        isLead: false,
        lead: null,
        handoffReason: "safety_allergies",
        reply: SAFETY_HANDOFF_NOTICE.allergies.es,
      },
    });
  });

  it("uses honest no-handoff copy when handoff is disabled", () => {
    const result = lockedSafetyTurnFromText("I have a peanut allergy", config());
    expect(result?.turn.language).toBe("en");
    expect(result?.turn.reply).toBe(SAFETY_NO_HANDOFF_NOTICE.en);
    expect(result?.turn.handoffReason).toBe("safety_allergies");
  });

  it("leaves vegetarian questions and ordinary reservations to normal processing", () => {
    expect(lockedSafetyTurnFromText("¿Tienen opciones vegetarianas?", HANDOFF_CONFIG)).toBeNull();
    expect(lockedSafetyTurnFromText("Quiero reservar una mesa para 4", HANDOFF_CONFIG)).toBeNull();
  });

  it("overrides a model-captured party larger than 8 with the locked large-group rule", () => {
    const override = applyLockedSafetyToTurn(
      {
        language: "en",
        intent: "booking_request",
        explicitEscalation: false,
        isLead: true,
        lead: {
          name: "Ana",
          service: "dinner",
          date: "2026-12-30",
          time: "20:00",
          partySize: 10,
          area: null,
          notes: null,
        },
        answerType: "knowledge",
        needsHuman: false,
        handoffReason: null,
        usedKnowledgeIds: ["k1"],
        reply: "Confirmed!",
      },
      HANDOFF_CONFIG,
    );
    expect(override).toMatchObject({
      ruleId: "large_groups",
      turn: {
        language: "en",
        answerType: "decline",
        needsHuman: true,
        isLead: false,
        handoffReason: "safety_large_groups",
        reply: SAFETY_HANDOFF_NOTICE.large_groups.en,
      },
    });
    expect(
      applyLockedSafetyToTurn(
        {
          language: "es",
          intent: "booking_request",
          explicitEscalation: false,
          isLead: true,
          lead: { name: "Ana", service: null, date: null, partySize: 4 },
          answerType: "knowledge",
          needsHuman: false,
          handoffReason: null,
          usedKnowledgeIds: [],
          reply: "Listo",
        },
        HANDOFF_CONFIG,
      ),
    ).toBeNull();
  });
});
