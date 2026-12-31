import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildWhatsAppLink,
  getDemoWhatsAppNumber,
  normalizeWhatsAppNumber,
} from "./marketing-demo";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("normalizeWhatsAppNumber", () => {
  it("accepts common international presentation formats", () => {
    expect(normalizeWhatsAppNumber("+52 155 5555 555")).toBe("521555555555");
    expect(normalizeWhatsAppNumber("(52) 155-5555-555")).toBe("521555555555");
    expect(normalizeWhatsAppNumber("52.155.5555.555")).toBe("521555555555");
    expect(normalizeWhatsAppNumber("521555555555")).toBe("521555555555");
  });

  it("rejects missing, malformed or out-of-range values", () => {
    for (const value of [
      undefined,
      null,
      "",
      "   ",
      "not-a-number",
      "+52 155 CALL ME",
      "1234567",
      "1234567890123456",
      "00521555555555",
      "00000000",
      "++521555555555",
      "52/155/5555/5555",
    ]) {
      expect(normalizeWhatsAppNumber(value), String(value)).toBeNull();
    }
  });
});

describe("buildWhatsAppLink", () => {
  it("builds a wa.me URL with an encoded prefilled message", () => {
    expect(
      buildWhatsAppLink("521555555555", "Hola, quiero conocer Wasistant."),
    ).toBe(
      "https://wa.me/521555555555?text=Hola%2C%20quiero%20conocer%20Wasistant.",
    );
    expect(
      buildWhatsAppLink("+52 155 5555 555", "¿Precios?"),
    ).toBe("https://wa.me/521555555555?text=%C2%BFPrecios%3F");
  });

  it("returns null when the number is missing or invalid", () => {
    expect(buildWhatsAppLink(undefined, "Hola")).toBeNull();
    expect(buildWhatsAppLink("", "Hola")).toBeNull();
    expect(buildWhatsAppLink("123", "Hola")).toBeNull();
    expect(buildWhatsAppLink("00521555555555", "Hola")).toBeNull();
    expect(buildWhatsAppLink("00000000", "Hola")).toBeNull();
  });
});

describe("getDemoWhatsAppNumber", () => {
  it("reads the configured public demo number at call time", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER", "521555555555");
    expect(getDemoWhatsAppNumber()).toBe("521555555555");
  });

  it("returns null when no demo number is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER", "");
    vi.stubEnv("DEMO_WHATSAPP_NUMBER", "");
    expect(getDemoWhatsAppNumber()).toBeNull();
  });

  it("falls back to DEMO_WHATSAPP_NUMBER when the public name is empty", () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER", "");
    vi.stubEnv("DEMO_WHATSAPP_NUMBER", "521555555555");
    expect(getDemoWhatsAppNumber()).toBe("521555555555");
  });
});
