import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";
import { createAiService, isOfflineLlmKey, resolveLlmMode } from "../src/services/ai-service.ts";
import { offlineAi } from "../src/services/offline-ai.ts";
import type { Logger } from "../src/logger.ts";
import { DEFAULT_LLM_ENDPOINT, DEFAULT_LLM_MODEL } from "@ab/ai";
import { loadEnv } from "../src/env.ts";
import type { Env } from "../src/env.ts";

const BASE_ENV = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:55432/automation",
  META_APP_SECRET: "test-meta-app-secret",
  META_VERIFY_TOKEN: "test-verify-token",
  WHATSAPP_ACCESS_TOKEN: "test-wa-token",
  JWT_SECRET: "test-jwt-secret-0123456789-abcdefghijklmnop",
  MAKE_WEBHOOK_SIGNING_SECRET: "test-make-signing-secret",
  LLM_API_KEY: "",
  LLM_MODEL: "gpt-4o-mini",
  LLM_ENDPOINT: "https://api.openai.com/v1",
  LLM_MODE: "auto",
} as const;

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    ...BASE_ENV,
    WHATSAPP_API_VERSION: "v21.0",
    SEED_WA_PHONE_NUMBER_ID: "",
    MAKE_HANDOFF_WEBHOOK_URL: undefined,
    API_PORT: 3001,
    API_BASE_URL: "http://localhost:3001",
    DASHBOARD_URL: "http://localhost:3000",
    LLM_TIMEOUT_MS: 20000,
    LLM_CAPACITY_MAX_CONCURRENT: 8,
    LLM_CAPACITY_RESERVED_LIVE_SLOTS: 2,
    PREVIEW_LLM_MAX_CONCURRENT: 2,
    PREVIEW_LLM_MAX_PER_MINUTE: 60,
    WHATSAPP_TYPING_INDICATOR_ENABLED: false,
    ...overrides,
  };
}

function fakeLogger() {
  const info = vi.fn();
  const warn = vi.fn();
  const error = vi.fn();
  const logger: Logger = { info, warn, error };
  return { logger, info, warn, error };
}

describe("isOfflineLlmKey", () => {
  it("treats empty/whitespace keys as offline", () => {
    expect(isOfflineLlmKey(undefined)).toBe(true);
    expect(isOfflineLlmKey("")).toBe(true);
    expect(isOfflineLlmKey("   ")).toBe(true);
  });

  it("treats every placeholder prefix as offline", () => {
    for (const key of [
      "dev-anything",
      "placeholder-key",
      "replace-me",
      "changeme",
      "choose-a-random-secret",
      "sk-dev-ci-placeholder-key",
      "SK-DEV-upper",
    ]) {
      expect(isOfflineLlmKey(key), key).toBe(true);
    }
  });

  it("treats any other non-empty key as live, regardless of length", () => {
    expect(isOfflineLlmKey("ollama-local")).toBe(false);
    expect(isOfflineLlmKey("sk-proj-abc")).toBe(false);
    expect(isOfflineLlmKey("  x  ")).toBe(false);
  });
});

describe("resolveLlmMode", () => {
  it("auto uses the key heuristic", () => {
    expect(resolveLlmMode("auto", "")).toBe("offline");
    expect(resolveLlmMode("auto", "sk-dev-123")).toBe("offline");
    expect(resolveLlmMode("auto", "sk-proj-real")).toBe("live");
    expect(resolveLlmMode("auto", "ollama-local")).toBe("live");
  });

  it("offline always wins, even with a real key", () => {
    expect(resolveLlmMode("offline", "sk-proj-real")).toBe("offline");
    expect(resolveLlmMode("offline", undefined)).toBe("offline");
  });

  it("live requires a non-empty, non-placeholder key", () => {
    expect(() => resolveLlmMode("live", "")).toThrow("LLM_MODE=live requires a real LLM_API_KEY");
    expect(() => resolveLlmMode("live", "sk-dev-123")).toThrow(
      "LLM_MODE=live requires a real LLM_API_KEY",
    );
    expect(resolveLlmMode("live", "ollama-local")).toBe("live");
    expect(resolveLlmMode("live", "sk-proj-real")).toBe("live");
  });
});

describe("createAiService", () => {
  it("returns the offline gateway with a warning in auto + empty key", () => {
    const { logger, warn, info } = fakeLogger();
    const service = createAiService(makeEnv({ LLM_MODE: "auto", LLM_API_KEY: "" }), logger);
    expect(service).toBe(offlineAi);
    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ llmMode: "auto", model: "gpt-4o-mini" }),
      expect.stringContaining("offline classifier"),
    );
  });

  it("returns the configured gateway in auto + real key", () => {
    const { logger, warn, info } = fakeLogger();
    const service = createAiService(
      makeEnv({
        LLM_MODE: "auto",
        LLM_API_KEY: "ollama-local",
        LLM_MODEL: "llama3.2",
        LLM_ENDPOINT: "http://localhost:11434/v1",
      }),
      logger,
    );
    expect(service).not.toBe(offlineAi);
    expect(warn).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(
      {
        llmMode: "auto",
        model: "llama3.2",
        endpoint: "http://localhost:11434/v1",
      },
      "using the configured LLM gateway",
    );
  });

  it("forces offline in offline mode even with a real key", () => {
    const { logger, warn, info } = fakeLogger();
    const service = createAiService(
      makeEnv({ LLM_MODE: "offline", LLM_API_KEY: "sk-proj-real" }),
      logger,
    );
    expect(service).toBe(offlineAi);
    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ llmMode: "offline" }),
      expect.stringContaining("LLM_MODE=offline"),
    );
  });

  it("throws in live mode with a placeholder key", () => {
    const { logger } = fakeLogger();
    expect(() =>
      createAiService(makeEnv({ LLM_MODE: "live", LLM_API_KEY: "sk-dev-123" }), logger),
    ).toThrow("LLM_MODE=live requires a real LLM_API_KEY");
  });
});

describe("loadEnv LLM configuration", () => {
  let snapshot: NodeJS.ProcessEnv;
  let warnSpy: MockInstance<typeof console.warn>;

  function setEnv(overrides: Record<string, string | undefined> = {}): void {
    for (const key of [
      ...Object.keys(BASE_ENV),
      "NODE_ENV",
      "OPENAI_API_KEY",
      "OPENAI_MODEL",
      "WHATSAPP_API_VERSION",
      "SEED_WA_PHONE_NUMBER_ID",
      "MAKE_HANDOFF_WEBHOOK_URL",
      "API_PORT",
      "API_BASE_URL",
      "DASHBOARD_URL",
      "LLM_TIMEOUT_MS",
      "LLM_CAPACITY_MAX_CONCURRENT",
      "LLM_CAPACITY_RESERVED_LIVE_SLOTS",
      "PREVIEW_LLM_MAX_CONCURRENT",
      "PREVIEW_LLM_MAX_PER_MINUTE",
      "WHATSAPP_TYPING_INDICATOR_ENABLED",
    ]) {
      delete process.env[key];
    }
    Object.assign(process.env, BASE_ENV, overrides);
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete process.env[key];
    }
  }

  beforeEach(() => {
    snapshot = { ...process.env };
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in snapshot)) delete process.env[key];
    }
    Object.assign(process.env, snapshot);
    vi.restoreAllMocks();
  });

  it("applies the LLM defaults when variables are absent", () => {
    setEnv({ LLM_API_KEY: undefined, LLM_MODEL: undefined, LLM_ENDPOINT: undefined, LLM_MODE: undefined });
    const env = loadEnv({ loadDotEnv: false });
    expect(env.LLM_API_KEY).toBe("");
    expect(env.LLM_MODEL).toBe(DEFAULT_LLM_MODEL);
    expect(env.LLM_ENDPOINT).toBe(DEFAULT_LLM_ENDPOINT);
    expect(env.LLM_MODE).toBe("auto");
  });

  it("treats an empty LLM_ENDPOINT as the default endpoint", () => {
    setEnv({ LLM_ENDPOINT: "" });
    expect(loadEnv({ loadDotEnv: false }).LLM_ENDPOINT).toBe(DEFAULT_LLM_ENDPOINT);
  });

  it("rejects an invalid LLM_ENDPOINT", () => {
    setEnv({ LLM_ENDPOINT: "not-a-url" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/LLM_ENDPOINT must be a valid URL/);
  });

  it("fails fast in live mode with an empty or placeholder key", () => {
    setEnv({ LLM_MODE: "live", LLM_API_KEY: "" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/LLM_MODE=live requires a real LLM_API_KEY/);

    setEnv({ LLM_MODE: "live", LLM_API_KEY: "sk-dev-ci-placeholder-key" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/LLM_MODE=live requires a real LLM_API_KEY/);
  });

  it("accepts any non-placeholder key in live mode (including local endpoints)", () => {
    setEnv({
      LLM_MODE: "live",
      LLM_API_KEY: "ollama-local",
      LLM_ENDPOINT: "http://localhost:11434/v1",
      LLM_MODEL: "llama3.2",
    });
    const env = loadEnv({ loadDotEnv: false });
    expect(env.LLM_MODE).toBe("live");
    expect(env.LLM_API_KEY).toBe("ollama-local");
    expect(env.LLM_ENDPOINT).toBe("http://localhost:11434/v1");
    expect(env.LLM_MODEL).toBe("llama3.2");
  });

  it("accepts offline mode without a key or with a real key", () => {
    setEnv({ LLM_MODE: "offline", LLM_API_KEY: undefined });
    expect(loadEnv({ loadDotEnv: false }).LLM_MODE).toBe("offline");

    setEnv({ LLM_MODE: "offline", LLM_API_KEY: "sk-proj-real" });
    expect(loadEnv({ loadDotEnv: false }).LLM_MODE).toBe("offline");
  });

  it("rejects an unknown LLM_MODE", () => {
    setEnv({ LLM_MODE: "sometimes" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/Invalid environment/);
  });

  it("defaults and validates LLM_TIMEOUT_MS", () => {
    setEnv({ LLM_TIMEOUT_MS: undefined });
    expect(loadEnv({ loadDotEnv: false }).LLM_TIMEOUT_MS).toBe(20000);
    setEnv({ LLM_TIMEOUT_MS: "15000" });
    expect(loadEnv({ loadDotEnv: false }).LLM_TIMEOUT_MS).toBe(15000);
    setEnv({ LLM_TIMEOUT_MS: "0" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/Invalid environment/);
    setEnv({ LLM_TIMEOUT_MS: "bogus" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/Invalid environment/);
  });

  it("defaults and validates preview LLM capacity limits", () => {
    setEnv({
      LLM_CAPACITY_MAX_CONCURRENT: undefined,
      LLM_CAPACITY_RESERVED_LIVE_SLOTS: undefined,
      PREVIEW_LLM_MAX_CONCURRENT: undefined,
      PREVIEW_LLM_MAX_PER_MINUTE: undefined,
    });
    const env = loadEnv({ loadDotEnv: false });
    expect(env.LLM_CAPACITY_MAX_CONCURRENT).toBe(8);
    expect(env.LLM_CAPACITY_RESERVED_LIVE_SLOTS).toBe(2);
    expect(env.PREVIEW_LLM_MAX_CONCURRENT).toBe(2);
    expect(env.PREVIEW_LLM_MAX_PER_MINUTE).toBe(60);

    setEnv({
      LLM_CAPACITY_MAX_CONCURRENT: "2",
      LLM_CAPACITY_RESERVED_LIVE_SLOTS: "2",
    });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(
      /LLM_CAPACITY_RESERVED_LIVE_SLOTS: must be less than LLM_CAPACITY_MAX_CONCURRENT/,
    );
  });

  it("parses WHATSAPP_TYPING_INDICATOR_ENABLED strictly and defaults to false", () => {
    setEnv({ WHATSAPP_TYPING_INDICATOR_ENABLED: undefined });
    expect(loadEnv({ loadDotEnv: false }).WHATSAPP_TYPING_INDICATOR_ENABLED).toBe(false);
    setEnv({ WHATSAPP_TYPING_INDICATOR_ENABLED: " true " });
    expect(loadEnv({ loadDotEnv: false }).WHATSAPP_TYPING_INDICATOR_ENABLED).toBe(true);
    setEnv({ WHATSAPP_TYPING_INDICATOR_ENABLED: "false" });
    expect(loadEnv({ loadDotEnv: false }).WHATSAPP_TYPING_INDICATOR_ENABLED).toBe(false);
    setEnv({ WHATSAPP_TYPING_INDICATOR_ENABLED: "maybe" });
    expect(() => loadEnv({ loadDotEnv: false })).toThrow(/Invalid environment/);
  });

  it("warns about legacy OPENAI_* vars and ignores them", () => {
    setEnv({
      LLM_MODE: "auto",
      LLM_API_KEY: "",
      LLM_MODEL: undefined,
      OPENAI_API_KEY: "sk-legacy-looking-key",
      OPENAI_MODEL: "gpt-4o",
    });
    const env = loadEnv({ loadDotEnv: false });
    expect(env.LLM_API_KEY).toBe("");
    expect(env.LLM_MODEL).toBe(DEFAULT_LLM_MODEL);
    const warnings = warnSpy.mock.calls.map((call) => String(call[0]));
    expect(warnings.some((line) => line.includes("Ignoring legacy OPENAI_API_KEY, OPENAI_MODEL"))).toBe(
      true,
    );
  });
});
