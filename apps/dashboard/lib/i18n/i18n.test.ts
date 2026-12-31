import { describe, expect, it } from "vitest";
import es from "./messages/es.json";
import en from "./messages/en.json";
import {
  DEFAULT_LOCALE,
  formatUiLocale,
  normalizeLocale,
  translate,
} from "./index";

describe("i18n dictionaries", () => {
  it("has matching ES/EN keys", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  });

  it("omits stale unsupported/coming-soon keys while keeping active disabled copy", () => {
    const stalePrefixes = [
      "assistant.unsupported.",
      "preview.upcoming.",
      "home.planned.",
      "knowledge.comingSoon",
      "knowledge.translation.",
    ];
    for (const dictionary of [es, en] as Array<Record<string, string>>) {
      const keys = Object.keys(dictionary);
      for (const prefix of stalePrefixes) {
        expect(keys.filter((key) => key.startsWith(prefix))).toEqual([]);
      }
      expect(dictionary["settings.capabilities.comingSoon"]).toBeTruthy();
    }
  });

  it("normalizes unknown or empty locales to Spanish", () => {
    expect(normalizeLocale("es")).toBe("es");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe(DEFAULT_LOCALE);
    expect(normalizeLocale(null)).toBe(DEFAULT_LOCALE);
    expect(normalizeLocale("")).toBe(DEFAULT_LOCALE);
  });

  it("translates and interpolates placeholders", () => {
    expect(translate("es", "login.title")).toBe("Iniciar sesión");
    expect(translate("en", "login.title")).toBe("Sign in");
    expect(
      translate("en", "header.wordmarkAria", { name: "Acme" }),
    ).toBe("Acme, go to Home");
    expect(
      translate("es", "header.wordmarkAria", { name: "Acme" }),
    ).toBe("Acme, ir a Inicio");
    expect(translate("en", "health.aria.detail", { label: "Active" })).toBe(
      "Active. View assistant health details",
    );
  });

  it("falls back to Spanish for unknown locales or missing keys", () => {
    expect(translate("fr", "login.title")).toBe("Iniciar sesión");
    expect(translate("en", "missing.key")).toBe("missing.key");

    const mutableEn = en as Record<string, string>;
    const original = mutableEn["login.title"] ?? "Iniciar sesión";
    try {
      delete mutableEn["login.title"];
      expect(translate("en", "login.title")).toBe("Iniciar sesión");
    } finally {
      mutableEn["login.title"] = original;
    }
  });

  it("maps UI locales to Intl locales", () => {
    expect(formatUiLocale("es")).toBe("es-MX");
    expect(formatUiLocale("en")).toBe("en-US");
  });
});
