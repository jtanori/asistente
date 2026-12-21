import { validatePublishConfig } from "@ab/config";
import { describe, expect, it } from "vitest";
import { buildSeedConfig } from "./seed-config.ts";

describe("buildSeedConfig", () => {
  it("seeds a publishable config without a handoff webhook", () => {
    const { config, warnings } = buildSeedConfig({});

    expect(config.handoff.enabled).toBe(false);
    expect(config.handoff.notifyWebhookUrl).toBeUndefined();
    expect(config.assistant.fallback).toBe("polite_decline");
    expect(config.modules.humanHandoff).toBe(true);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("MAKE_HANDOFF_WEBHOOK_URL is not set");

    expect(validatePublishConfig(config)).toEqual({ ok: true, config });
  });

  it("seeds a publishable config with a handoff webhook", () => {
    const { config, warnings } = buildSeedConfig({
      handoffWebhookUrl: "https://hooks.make.com/demo",
    });

    expect(config.handoff.enabled).toBe(true);
    expect(config.handoff.notifyWebhookUrl).toBe("https://hooks.make.com/demo");
    expect(config.assistant.fallback).toBe("human_handoff");
    expect(warnings).toEqual([]);

    expect(validatePublishConfig(config)).toEqual({ ok: true, config });
  });

  it("ignores a blank webhook url", () => {
    const { config, warnings } = buildSeedConfig({ handoffWebhookUrl: "   " });

    expect(config.handoff.enabled).toBe(false);
    expect(warnings).toHaveLength(1);
  });
});
