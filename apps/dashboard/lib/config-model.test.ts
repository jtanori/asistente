import { expect, test } from "vitest";
import {
  defaultConfig,
  isHandoffWebhookMissing,
  normalizeLoadedConfig,
  setAssistantFallback,
  setHandoffEnabled,
  setModuleEnabled,
  validateClient,
} from "./config-model";
import { createTranslator } from "./i18n";

const t = createTranslator("es");

test("normalizeLoadedConfig repairs legacy handoff dependencies", () => {
  const fromHandoff = normalizeLoadedConfig({
    handoff: { enabled: true },
    modules: { humanHandoff: false },
  });
  expect(fromHandoff.handoff.enabled).toBe(true);
  expect(fromHandoff.modules.humanHandoff).toBe(true);

  const fromFallback = normalizeLoadedConfig({
    assistant: { fallback: "human_handoff" },
    modules: { humanHandoff: false },
    handoff: { enabled: false },
  });
  expect(fromFallback.assistant.fallback).toBe("human_handoff");
  expect(fromFallback.handoff.enabled).toBe(true);
  expect(fromFallback.modules.humanHandoff).toBe(true);

  const untouched = normalizeLoadedConfig({
    assistant: { fallback: "polite_decline" },
    handoff: { enabled: false },
    modules: { humanHandoff: false },
  });
  expect(untouched.handoff.enabled).toBe(false);
  expect(untouched.modules.humanHandoff).toBe(false);
});

test("handoff editor helpers keep module and fallback coherent", () => {
  const config = defaultConfig("Casa Prueba");

  setHandoffEnabled(config, true);
  expect(config.handoff.enabled).toBe(true);
  expect(config.modules.humanHandoff).toBe(true);

  setHandoffEnabled(config, false);
  expect(config.handoff.enabled).toBe(false);
  expect(config.modules.humanHandoff).toBe(true);
  expect(config.assistant.fallback).toBe("polite_decline");

  setAssistantFallback(config, "human_handoff");
  expect(config.assistant.fallback).toBe("human_handoff");
  expect(config.handoff.enabled).toBe(true);
  expect(config.modules.humanHandoff).toBe(true);

  setModuleEnabled(config, "humanHandoff", false);
  expect(config.modules.humanHandoff).toBe(false);
  expect(config.handoff.enabled).toBe(false);
  expect(config.assistant.fallback).toBe("polite_decline");
});

test("publish validation explains the missing handoff webhook", () => {
  const config = defaultConfig("Casa Prueba");
  setHandoffEnabled(config, true);
  expect(isHandoffWebhookMissing(config)).toBe(true);

  const blocked = validateClient(config, t, "publish");
  expect(blocked.map((issue) => issue.path)).toContain("handoff.notifyWebhookUrl");

  config.handoff.notifyWebhookUrl = "https://hooks.example.test/handoff";
  expect(isHandoffWebhookMissing(config)).toBe(false);
  expect(validateClient(config, t, "publish")).toEqual([]);
});

test("normalizeLoadedConfig keeps the optional time lead field", () => {
  const normalized = normalizeLoadedConfig({
    lead: { requiredFields: ["name", "date", "time"] },
  });
  expect(normalized.lead.requiredFields).toEqual(["name", "date", "time"]);
});
