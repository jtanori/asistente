import { describe, expect, it } from "vitest";
import { withRetry } from "../src/retry.ts";

describe("withRetry", () => {
  it("returns the first successful attempt without sleeping", async () => {
    let calls = 0;
    const result = await withRetry(async () => {
      calls += 1;
      return "ok";
    });

    expect(result).toBe("ok");
    expect(calls).toBe(1);
  });

  it("retries after a failure and returns the later result", async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error("boom");
        return "recovered";
      },
      { retries: 3, baseMs: 1 },
    );

    expect(result).toBe("recovered");
    expect(calls).toBe(3);
  });

  it("stops as soon as shouldRetry says no", async () => {
    let calls = 0;

    await expect(
      withRetry(
        async () => {
          calls += 1;
          throw new Error("fatal");
        },
        { retries: 5, baseMs: 1, shouldRetry: () => false },
      ),
    ).rejects.toThrow("fatal");

    expect(calls).toBe(1);
  });

  it("throws the last error once retries are exhausted", async () => {
    let calls = 0;

    await expect(
      withRetry(
        async () => {
          calls += 1;
          throw new Error(`attempt ${calls}`);
        },
        { retries: 2, baseMs: 1 },
      ),
    ).rejects.toThrow("attempt 3");

    expect(calls).toBe(3);
  });

  it("backs off exponentially between attempts", async () => {
    const started = Date.now();

    await expect(
      withRetry(
        async () => {
          throw new Error("always");
        },
        { retries: 3, baseMs: 20, shouldRetry: () => true },
      ),
    ).rejects.toThrow("always");

    // 20 + 40 + 80 = 140ms of backoff (plus scheduling overhead).
    expect(Date.now() - started).toBeGreaterThanOrEqual(140);
  });
});
