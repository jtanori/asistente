import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  AiResponseError,
  DEFAULT_LLM_ENDPOINT,
  DEFAULT_LLM_MODEL,
  getLlmClient,
  getLlmEndpoint,
  getLlmModel,
  getLlmTimeoutMs,
} from "./client.ts";

const KEYS = ["LLM_API_KEY", "LLM_ENDPOINT", "LLM_MODEL", "LLM_TIMEOUT_MS"] as const;
type EnvKey = (typeof KEYS)[number];

describe("LLM client config (LLM_* env vars)", () => {
  let saved: Partial<Record<EnvKey, string | undefined>>;

  beforeEach(() => {
    saved = {};
    for (const key of KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of KEYS) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("defaults the endpoint and strips trailing slashes", () => {
    expect(getLlmEndpoint()).toBe(DEFAULT_LLM_ENDPOINT);
    process.env.LLM_ENDPOINT = "   ";
    expect(getLlmEndpoint()).toBe(DEFAULT_LLM_ENDPOINT);
    process.env.LLM_ENDPOINT = "  https://example.test/v1///  ";
    expect(getLlmEndpoint()).toBe("https://example.test/v1");
  });

  it("defaults and trims the model", () => {
    expect(getLlmModel()).toBe(DEFAULT_LLM_MODEL);
    process.env.LLM_MODEL = "   ";
    expect(getLlmModel()).toBe(DEFAULT_LLM_MODEL);
    process.env.LLM_MODEL = "  llama3.2  ";
    expect(getLlmModel()).toBe("llama3.2");
  });

  it("defaults and parses the LLM timeout", () => {
    expect(getLlmTimeoutMs()).toBe(20_000);
    process.env.LLM_TIMEOUT_MS = " 15000 ";
    expect(getLlmTimeoutMs()).toBe(15_000);
    process.env.LLM_TIMEOUT_MS = "0";
    expect(getLlmTimeoutMs()).toBe(20_000);
    process.env.LLM_TIMEOUT_MS = "not-a-number";
    expect(getLlmTimeoutMs()).toBe(20_000);
  });

  it("uses a single retry layer (SDK maxRetries 0) and rebuilds on timeout change", () => {
    process.env.LLM_API_KEY = "key-one";
    process.env.LLM_TIMEOUT_MS = "10000";
    const first = getLlmClient();
    expect(first.maxRetries).toBe(0);

    process.env.LLM_TIMEOUT_MS = "12000";
    expect(getLlmClient()).not.toBe(first);
  });

  it("refuses to build a client without LLM_API_KEY", () => {
    expect(() => getLlmClient()).toThrow(AiResponseError);
    expect(() => getLlmClient()).toThrow("LLM_API_KEY is not set");
    process.env.LLM_API_KEY = "   ";
    expect(() => getLlmClient()).toThrow("LLM_API_KEY is not set");
  });

  it("uses the default endpoint unless LLM_ENDPOINT is set", () => {
    process.env.LLM_API_KEY = "local-key";
    const client = getLlmClient();
    expect(client.apiKey).toBe("local-key");
    expect(client.baseURL).toBe(DEFAULT_LLM_ENDPOINT);
  });

  it("points the SDK at LLM_ENDPOINT and trims the key", () => {
    process.env.LLM_API_KEY = "  ollama-local  ";
    process.env.LLM_ENDPOINT = " http://localhost:11434/v1/ ";
    const client = getLlmClient();
    expect(client.apiKey).toBe("ollama-local");
    expect(client.baseURL).toBe("http://localhost:11434/v1");
  });

  it("reuses the client while key and endpoint are unchanged", () => {
    process.env.LLM_API_KEY = "key-one";
    process.env.LLM_ENDPOINT = "https://example.test/v1";
    const first = getLlmClient();
    const second = getLlmClient();
    expect(second).toBe(first);

    // Same normalized endpoint (extra trailing slash) still reuses the client.
    process.env.LLM_ENDPOINT = "https://example.test/v1/";
    expect(getLlmClient()).toBe(first);
  });

  it("rebuilds the client when the key or endpoint changes", () => {
    process.env.LLM_API_KEY = "key-one";
    process.env.LLM_ENDPOINT = "https://example.test/v1";
    const first = getLlmClient();

    process.env.LLM_API_KEY = "key-two";
    const second = getLlmClient();
    expect(second).not.toBe(first);
    expect(second.apiKey).toBe("key-two");

    process.env.LLM_ENDPOINT = "https://other.test/v1";
    const third = getLlmClient();
    expect(third).not.toBe(second);
    expect(third.baseURL).toBe("https://other.test/v1");
  });
});
