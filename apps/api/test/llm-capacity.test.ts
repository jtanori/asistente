import { describe, expect, it } from "vitest";
import {
  PreviewCapacityError,
  createLlmCapacityGuard,
} from "../src/services/llm-capacity.ts";

describe("createLlmCapacityGuard", () => {
  it("limits preview concurrency and releases slots idempotently", () => {
    const guard = createLlmCapacityGuard({
      maxConcurrent: 8,
      reservedLiveSlots: 2,
      previewMaxConcurrent: 1,
      previewMaxPerMinute: 10,
    });

    const release = guard.acquirePreview();
    expect(guard.snapshot()).toMatchObject({
      previewInFlight: 1,
      previewCallsInWindow: 1,
    });

    try {
      guard.acquirePreview();
      throw new Error("expected concurrent preview to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(PreviewCapacityError);
      expect((error as PreviewCapacityError).reason).toBe("concurrency");
    }

    release();
    release();
    expect(guard.snapshot().previewInFlight).toBe(0);

    const releaseAgain = guard.acquirePreview();
    releaseAgain();
    expect(guard.snapshot().previewInFlight).toBe(0);
  });

  it("reserves live slots for preview gating without ever rejecting live calls", async () => {
    const guard = createLlmCapacityGuard({
      maxConcurrent: 3,
      reservedLiveSlots: 2,
      previewMaxConcurrent: 2,
      previewMaxPerMinute: 10,
    });

    const releasePreview = guard.acquirePreview();
    expect(guard.snapshot().previewInFlight).toBe(1);
    expect(() => guard.acquirePreview()).toThrowError(PreviewCapacityError);
    releasePreview();

    let finishLive: (() => void) | undefined;
    const livePromise = guard.runLive(
      () =>
        new Promise<void>((resolve) => {
          finishLive = resolve;
        }),
    );
    expect(guard.snapshot().liveInFlight).toBe(1);

    try {
      guard.acquirePreview();
      throw new Error("expected preview to respect reserved live slots");
    } catch (error) {
      expect(error).toBeInstanceOf(PreviewCapacityError);
      expect((error as PreviewCapacityError).reason).toBe("concurrency");
    }

    finishLive?.();
    await livePromise;
    expect(guard.snapshot().liveInFlight).toBe(0);

    const releaseAfterLive = guard.acquirePreview();
    releaseAfterLive();
    expect(guard.snapshot().previewInFlight).toBe(0);
  });

  it("enforces a per-minute preview budget and resets after the window", () => {
    let now = 1_000;
    const guard = createLlmCapacityGuard({
      maxConcurrent: 8,
      reservedLiveSlots: 2,
      previewMaxConcurrent: 2,
      previewMaxPerMinute: 2,
      windowMs: 60_000,
      now: () => now,
    });

    const first = guard.acquirePreview();
    first();
    const second = guard.acquirePreview();
    second();

    try {
      guard.acquirePreview();
      throw new Error("expected preview budget to be exhausted");
    } catch (error) {
      expect(error).toBeInstanceOf(PreviewCapacityError);
      const capacityError = error as PreviewCapacityError;
      expect(capacityError.reason).toBe("budget");
      expect(capacityError.retryAfterSeconds).toBe(60);
    }

    now += 60_000;
    const afterWindow = guard.acquirePreview();
    afterWindow();
    expect(guard.snapshot().previewCallsInWindow).toBe(1);
  });

  it("releases live accounting on errors and validates options", async () => {
    const guard = createLlmCapacityGuard();
    await expect(
      guard.runLive(async () => {
        throw new Error("provider down");
      }),
    ).rejects.toThrow("provider down");
    expect(guard.snapshot().liveInFlight).toBe(0);

    expect(() =>
      createLlmCapacityGuard({ maxConcurrent: 2, reservedLiveSlots: 2 }),
    ).toThrow(/reservedLiveSlots must be less than maxConcurrent/);
    expect(() => createLlmCapacityGuard({ previewMaxPerMinute: 0 })).toThrow(
      /previewMaxPerMinute must be a positive integer/,
    );
  });
});
