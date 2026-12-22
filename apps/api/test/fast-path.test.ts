import { describe, expect, it } from "vitest";
import { matchFastPath, resolveFastPathLocale } from "../src/services/fast-path.ts";

describe("matchFastPath — Tier 0 chitchat", () => {
  it.each([
    ["Hola", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["¡Hola!", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["hola!!", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["Buenos días.", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["BUENAS TARDES", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["Buenas noches", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["¿Qué tal?", { kind: "chitchat", intent: "greeting", locale: "es" }],
    ["Hello", { kind: "chitchat", intent: "greeting", locale: "en" }],
    ["hey!", { kind: "chitchat", intent: "greeting", locale: "en" }],
    ["Gracias", { kind: "chitchat", intent: "thanks", locale: "es" }],
    ["¡Muchas gracias!", { kind: "chitchat", intent: "thanks", locale: "es" }],
    ["gracias!!", { kind: "chitchat", intent: "thanks", locale: "es" }],
    ["Thank you", { kind: "chitchat", intent: "thanks", locale: "en" }],
    ["Thanks a lot", { kind: "chitchat", intent: "thanks", locale: "en" }],
    ["Adiós", { kind: "chitchat", intent: "bye", locale: "es" }],
    ["adiós!", { kind: "chitchat", intent: "bye", locale: "es" }],
    ["Hasta luego", { kind: "chitchat", intent: "bye", locale: "es" }],
    ["Bye", { kind: "chitchat", intent: "bye", locale: "en" }],
    ["See you later", { kind: "chitchat", intent: "bye", locale: "en" }],
  ])("matches %s", (text, expected) => {
    expect(matchFastPath(text)).toEqual(expected);
  });

  it("does not match a greeting combined with a real question", () => {
    expect(matchFastPath("Hola, ¿cuánto cuesta?")).toBeNull();
    expect(matchFastPath("Hello, how much is it?")).toBeNull();
  });

  it("does not match thanks with extra content", () => {
    expect(matchFastPath("gracias por nada")).toBeNull();
    expect(matchFastPath("thanks for nothing")).toBeNull();
  });
});

describe("matchFastPath — explicit escalation", () => {
  it("matches explicit requests for a person", () => {
    expect(matchFastPath("Quiero hablar con una persona")).toEqual({
      kind: "explicit_escalation",
      locale: "es",
    });
    expect(matchFastPath("Necesito hablar con un humano")).toEqual({
      kind: "explicit_escalation",
      locale: "es",
    });
    expect(matchFastPath("Can I speak to a human please?")).toEqual({
      kind: "explicit_escalation",
      locale: "en",
    });
  });

  it("does not match a negated request", () => {
    expect(matchFastPath("No quiero hablar con una persona")).toBeNull();
    expect(matchFastPath("No quiero hablar con una persona, solo quiero información")).toBeNull();
    expect(matchFastPath("I don't want to speak to a human")).toBeNull();
    expect(matchFastPath("Do not talk to a person")).toBeNull();
  });

  it("still matches when a leading no clarifies and then requests a person", () => {
    expect(matchFastPath("No, quiero hablar con una persona")).toEqual({
      kind: "explicit_escalation",
      locale: "es",
    });
  });
});

describe("resolveFastPathLocale", () => {
  it("keeps the detected locale when supported", () => {
    expect(resolveFastPathLocale("en", ["es", "en"], "es")).toBe("en");
  });

  it("falls back to the default language when unsupported", () => {
    expect(resolveFastPathLocale("en", ["es"], "es")).toBe("es");
  });
});
