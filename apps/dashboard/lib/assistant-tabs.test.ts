import { expect, test } from "vitest";
import { ASSISTANT_TABS, parseAssistantTab } from "./assistant-tabs";

test("assistant tabs expose the target order", () => {
  expect(ASSISTANT_TABS.map((tab) => tab.id)).toEqual([
    "personalidad",
    "reservas",
    "atencion-humana",
    "si-no-sabe",
  ]);
});

test("parseAssistantTab accepts known tabs and falls back to personality", () => {
  expect(parseAssistantTab("personalidad")).toBe("personalidad");
  expect(parseAssistantTab("reservas")).toBe("reservas");
  expect(parseAssistantTab("atencion-humana")).toBe("atencion-humana");
  expect(parseAssistantTab("si-no-sabe")).toBe("si-no-sabe");
  expect(parseAssistantTab(null)).toBe("personalidad");
  expect(parseAssistantTab("inventada")).toBe("personalidad");
  expect(parseAssistantTab("probar")).toBe("personalidad");
});
