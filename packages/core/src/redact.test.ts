import { describe, expect, it } from "vitest";
import { REDACTED, redactSecrets } from "./redact.ts";

describe("redactSecrets", () => {
  it("redacts matching keys at the top level", () => {
    expect(redactSecrets({ token: "abc", name: "Ana" })).toEqual({
      token: REDACTED,
      name: "Ana",
    });
  });

  it("redacts nested objects and arrays", () => {
    const input = {
      user: {
        password: "hunter2",
        profile: { apiKey: "sk-123", city: "Puerto Peñasco" },
      },
      headers: [{ authorization: "Bearer xyz" }, { accept: "application/json" }],
    };

    expect(redactSecrets(input)).toEqual({
      user: {
        password: REDACTED,
        profile: { apiKey: REDACTED, city: "Puerto Peñasco" },
      },
      headers: [{ authorization: REDACTED }, { accept: "application/json" }],
    });
  });

  it("matches case-insensitively and against api_key / credential variants", () => {
    expect(
      redactSecrets({
        ACCESS_TOKEN: "a",
        client_secret: "b",
        api_key: "c",
        apiKey: "d",
        Credential: "e",
        credentialsRef: "f",
        plain: "keep",
      }),
    ).toEqual({
      ACCESS_TOKEN: REDACTED,
      client_secret: REDACTED,
      api_key: REDACTED,
      apiKey: REDACTED,
      Credential: REDACTED,
      credentialsRef: REDACTED,
      plain: "keep",
    });
  });

  it("does not mutate the original object", () => {
    const original = { secret: "value", nested: { token: "t" } };
    redactSecrets(original);
    expect(original).toEqual({ secret: "value", nested: { token: "t" } });
  });

  it("passes primitives and non-plain objects through unchanged", () => {
    const date = new Date("2026-03-12T00:00:00Z");
    expect(redactSecrets(42)).toBe(42);
    expect(redactSecrets(null)).toBeNull();
    expect(redactSecrets({ when: date }).when).toBe(date);
  });
});
