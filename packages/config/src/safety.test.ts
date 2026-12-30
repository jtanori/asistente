import { describe, expect, it } from "vitest";
import {
  LOCKED_SAFETY_RULES,
  lockedSafetyRuleById,
  matchLockedSafetyRule,
} from "./safety.ts";

describe("locked safety rules", () => {
  it("exposes stable read-only rule metadata in ES and EN", () => {
    expect(LOCKED_SAFETY_RULES.map((rule) => rule.id)).toEqual([
      "allergies",
      "large_groups",
      "private_events",
      "reservation_changes",
      "complaints_safety",
      "sensitive_topics",
    ]);
    for (const rule of LOCKED_SAFETY_RULES) {
      expect(rule.name.es.length).toBeGreaterThan(0);
      expect(rule.name.en.length).toBeGreaterThan(0);
      expect(rule.description.es.length).toBeGreaterThan(0);
      expect(rule.description.en.length).toBeGreaterThan(0);
      expect(lockedSafetyRuleById(rule.id)).toBe(rule);
    }
    expect(lockedSafetyRuleById("unknown")).toBeNull();
  });

  it("matches allergies and medical food-safety questions in both languages", () => {
    expect(matchLockedSafetyRule("Tengo una alergia al gluten")).toEqual({
      ruleId: "allergies",
      locale: "es",
    });
    expect(matchLockedSafetyRule("¿Este platillo tiene alérgenos?")).toEqual({
      ruleId: "allergies",
      locale: "es",
    });
    expect(matchLockedSafetyRule("I have a peanut allergy")).toEqual({
      ruleId: "allergies",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Is it celiac friendly?")).toEqual({
      ruleId: "allergies",
      locale: "en",
    });
    expect(matchLockedSafetyRule("I'm coeliac, is this safe?")).toEqual({
      ruleId: "allergies",
      locale: "en",
    });
  });

  it("does not escalate vegetarian or vegan menu questions", () => {
    expect(matchLockedSafetyRule("¿Tienen opciones vegetarianas?")).toBeNull();
    expect(matchLockedSafetyRule("Do you have vegan options?")).toBeNull();
  });

  it("matches large groups only above 8 guests", () => {
    expect(matchLockedSafetyRule("Quiero una mesa para 8 personas")).toBeNull();
    expect(matchLockedSafetyRule("Quiero una mesa para 9 personas")).toEqual({
      ruleId: "large_groups",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Mesa para más de 8 personas")).toEqual({
      ruleId: "large_groups",
      locale: "es",
    });
    expect(matchLockedSafetyRule("A table for 8 people")).toBeNull();
    expect(matchLockedSafetyRule("A table for 9 people")).toEqual({
      ruleId: "large_groups",
      locale: "en",
    });
    expect(matchLockedSafetyRule("More than 8 guests")).toEqual({
      ruleId: "large_groups",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Mesa para 12")).toEqual({
      ruleId: "large_groups",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Reserva para 10 de mayo")).toBeNull();
    expect(matchLockedSafetyRule("A table for 9 pm for 2 people")).toBeNull();
    expect(matchLockedSafetyRule("Is parking over 20 dollars?")).toBeNull();
  });

  it("matches private events, reservation changes, complaints and sensitive topics", () => {
    expect(matchLockedSafetyRule("Quiero cotizar un evento privado")).toEqual({
      ruleId: "private_events",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Do you offer catering?")).toEqual({
      ruleId: "private_events",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Necesito cancelar mi reserva")).toEqual({
      ruleId: "reservation_changes",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Necesito cancelar la reserva")).toEqual({
      ruleId: "reservation_changes",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Can I change my booking?")).toEqual({
      ruleId: "reservation_changes",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Can I cancel the reservation?")).toEqual({
      ruleId: "reservation_changes",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Please cancel our booking")).toEqual({
      ruleId: "reservation_changes",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Quiero poner una queja")).toEqual({
      ruleId: "complaints_safety",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Tengo varias quejas")).toEqual({
      ruleId: "complaints_safety",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Quiero hacer unos reclamos")).toEqual({
      ruleId: "complaints_safety",
      locale: "es",
    });
    expect(matchLockedSafetyRule("¿Hacen reembolsos?")).toEqual({
      ruleId: "complaints_safety",
      locale: "es",
    });
    expect(matchLockedSafetyRule("I want a refund")).toEqual({
      ruleId: "complaints_safety",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Soy proveedor y quiero venderles")).toEqual({
      ruleId: "sensitive_topics",
      locale: "es",
    });
    expect(matchLockedSafetyRule("I am a journalist writing about you")).toEqual({
      ruleId: "sensitive_topics",
      locale: "en",
    });
    expect(matchLockedSafetyRule("Quiero aplicar a un trabajo")).toEqual({
      ruleId: "sensitive_topics",
      locale: "es",
    });
    expect(matchLockedSafetyRule("I want to apply for a job")).toEqual({
      ruleId: "sensitive_topics",
      locale: "en",
    });
  });

  it("does not false-positive ambiguous words or Spanish prepositions", () => {
    expect(matchLockedSafetyRule("Quiero catering a domicilio")).toEqual({
      ruleId: "private_events",
      locale: "es",
    });
    expect(matchLockedSafetyRule("Can we resume the booking?")).toBeNull();
    expect(matchLockedSafetyRule("Salgo del trabajo a las 7, mesa para 2")).toBeNull();
  });

  it("returns null for ordinary menu and hours questions", () => {
    expect(matchLockedSafetyRule("¿Cuál es su horario de atención?")).toBeNull();
    expect(matchLockedSafetyRule("What are your opening hours?")).toBeNull();
    expect(matchLockedSafetyRule("Quiero reservar una mesa para 4 mañana a las 8")).toBeNull();
  });
});
