import { describe, expect, it } from "vitest";
import { buildMissingFieldsPrompt, computeMissingFields } from "./leads.ts";
import type { LeadField } from "./types.ts";

const ALL: LeadField[] = ["name", "service", "date", "partySize"];

describe("computeMissingFields", () => {
  it("returns every required field that is absent", () => {
    expect(computeMissingFields({ name: "Ana Sofía" }, ALL)).toEqual([
      "service",
      "date",
      "partySize",
    ]);
  });

  it("treats blank strings as missing", () => {
    expect(computeMissingFields({ name: "   ", service: "chárter" }, ["name", "service"])).toEqual([
      "name",
    ]);
  });

  it("keeps the order of the required fields", () => {
    expect(computeMissingFields({}, ["partySize", "date", "name", "service"])).toEqual([
      "partySize",
      "date",
      "name",
      "service",
    ]);
  });

  it("returns an empty list when everything is present", () => {
    expect(
      computeMissingFields(
        { name: "Ana", service: "casa", date: "2026-03-12", partySize: 4 },
        ALL,
      ),
    ).toEqual([]);
  });

  it("returns an empty list when nothing is required", () => {
    expect(computeMissingFields({}, [])).toEqual([]);
  });
});

describe("buildMissingFieldsPrompt", () => {
  it("returns an empty string when nothing is missing", () => {
    expect(buildMissingFieldsPrompt([], "es")).toBe("");
    expect(buildMissingFieldsPrompt([], "en")).toBe("");
  });

  it("asks one polite question in Spanish", () => {
    expect(buildMissingFieldsPrompt(["name"], "es")).toBe(
      "Para poder ayudarte mejor, me podrías indicar tu nombre?",
    );
  });

  it("joins several questions in English", () => {
    expect(buildMissingFieldsPrompt(["date", "time", "partySize"], "en")).toBe(
      "So I can help you better, what date do you need it for, what time would you like and how many people will there be?",
    );
  });

  it("asks for time in Spanish", () => {
    expect(buildMissingFieldsPrompt(["time"], "es")).toBe(
      "Para poder ayudarte mejor, a qué hora te gustaría?",
    );
  });

  it("joins several questions in Spanish", () => {
    expect(buildMissingFieldsPrompt(["service", "date"], "es")).toBe(
      "Para poder ayudarte mejor, qué servicio te interesa y para qué fecha lo necesitas?",
    );
  });
});
