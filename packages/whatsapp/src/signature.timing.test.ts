import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifySignature } from "./signature.ts";

/**
 * §1.1: a wrong signature must cost the same as a right one, otherwise the
 * comparison itself becomes an oracle. Best-of-3 batches keep CI noise out.
 */
describe("verifySignature timing", () => {
  const secret = "timing-secret-0123456789";
  const raw = JSON.stringify({ hello: "world", n: 42 });
  const valid = `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`;
  const invalid = `sha256=${"ab".repeat(32)}`;

  function runBatch(runs: number, fn: () => void): number {
    const started = performance.now();
    for (let i = 0; i < runs; i += 1) fn();
    return performance.now() - started;
  }

  it("valid vs invalid differs by less than 5ms over 100 runs", () => {
    // warm up
    for (let i = 0; i < 20; i += 1) {
      verifySignature(raw, valid, secret);
      verifySignature(raw, invalid, secret);
    }

    // Interleaved best-of-N: a scheduler stall on a busy runner would
    // otherwise land on only one path and fake a timing difference.
    let validMs = Number.POSITIVE_INFINITY;
    let invalidMs = Number.POSITIVE_INFINITY;
    for (let batch = 0; batch < 9; batch += 1) {
      validMs = Math.min(validMs, runBatch(100, () => verifySignature(raw, valid, secret)));
      invalidMs = Math.min(invalidMs, runBatch(100, () => verifySignature(raw, invalid, secret)));
    }
    const delta = Math.abs(validMs - invalidMs);

    expect(delta).toBeLessThan(5);
  });

  it("both paths return the right verdict while timing", () => {
    expect(verifySignature(raw, valid, secret)).toBe(true);
    expect(verifySignature(raw, invalid, secret)).toBe(false);
  });
});
