export const LLM_CAPACITY_WINDOW_MS = 60_000;

export const LLM_CAPACITY_DEFAULTS = {
  maxConcurrent: 8,
  reservedLiveSlots: 2,
  previewMaxConcurrent: 2,
  previewMaxPerMinute: 60,
} as const;

export type PreviewCapacityRejectReason = "concurrency" | "budget";

/** Thrown before preview calls the LLM when its isolated capacity is exhausted. */
export class PreviewCapacityError extends Error {
  readonly reason: PreviewCapacityRejectReason;
  readonly retryAfterSeconds: number;

  constructor(reason: PreviewCapacityRejectReason, retryAfterSeconds: number) {
    super(`preview LLM capacity exhausted (${reason})`);
    this.name = "PreviewCapacityError";
    this.reason = reason;
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}

export interface LlmCapacitySnapshot {
  liveInFlight: number;
  previewInFlight: number;
  previewCallsInWindow: number;
  maxConcurrent: number;
  reservedLiveSlots: number;
  previewMaxConcurrent: number;
  previewMaxPerMinute: number;
}

export interface LlmCapacityGuard {
  /** Marks a live customer reply as in flight. Live calls are never rejected. */
  runLive<T>(operation: () => Promise<T>): Promise<T>;
  /**
   * Reserves preview capacity before an LLM call. Throws PreviewCapacityError
   * when the preview budget or the non-reserved concurrency is exhausted.
   */
  acquirePreview(): () => void;
  snapshot(): LlmCapacitySnapshot;
}

export interface LlmCapacityOptions {
  maxConcurrent?: number;
  reservedLiveSlots?: number;
  previewMaxConcurrent?: number;
  previewMaxPerMinute?: number;
  windowMs?: number;
  now?: () => number;
}

function assertPositiveInt(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
}

/**
 * In-memory, per-process LLM capacity guard shared by the live pipeline and the
 * dashboard preview endpoint. Preview can only use capacity left after the
 * reserved live slots; live replies are accounted for but never rejected.
 *
 * Limitation: the guard is process-local (same as the existing preview rate
 * limiter). The current Railway service runs a single API instance; running
 * multiple instances would require a shared store or per-instance limits.
 */
export function createLlmCapacityGuard(options: LlmCapacityOptions = {}): LlmCapacityGuard {
  const maxConcurrent = options.maxConcurrent ?? LLM_CAPACITY_DEFAULTS.maxConcurrent;
  const reservedLiveSlots =
    options.reservedLiveSlots ?? LLM_CAPACITY_DEFAULTS.reservedLiveSlots;
  const previewMaxConcurrent =
    options.previewMaxConcurrent ?? LLM_CAPACITY_DEFAULTS.previewMaxConcurrent;
  const previewMaxPerMinute =
    options.previewMaxPerMinute ?? LLM_CAPACITY_DEFAULTS.previewMaxPerMinute;
  const windowMs = options.windowMs ?? LLM_CAPACITY_WINDOW_MS;
  const now = options.now ?? (() => Date.now());

  assertPositiveInt("maxConcurrent", maxConcurrent);
  assertPositiveInt("previewMaxConcurrent", previewMaxConcurrent);
  assertPositiveInt("previewMaxPerMinute", previewMaxPerMinute);
  assertPositiveInt("windowMs", windowMs);
  if (!Number.isInteger(reservedLiveSlots) || reservedLiveSlots < 0) {
    throw new Error("reservedLiveSlots must be a non-negative integer");
  }
  if (reservedLiveSlots >= maxConcurrent) {
    throw new Error("reservedLiveSlots must be less than maxConcurrent");
  }

  let liveInFlight = 0;
  let previewInFlight = 0;
  const previewTimestamps: number[] = [];

  function prune(current: number): void {
    const cutoff = current - windowMs;
    while (previewTimestamps.length > 0 && (previewTimestamps[0] ?? current) <= cutoff) {
      previewTimestamps.shift();
    }
  }

  return {
    async runLive<T>(operation: () => Promise<T>): Promise<T> {
      liveInFlight += 1;
      try {
        return await operation();
      } finally {
        liveInFlight = Math.max(0, liveInFlight - 1);
      }
    },

    acquirePreview(): () => void {
      const current = now();
      prune(current);

      if (previewTimestamps.length >= previewMaxPerMinute) {
        const oldest = previewTimestamps[0] ?? current;
        const retryAfterSeconds = (oldest + windowMs - current) / 1000;
        throw new PreviewCapacityError("budget", retryAfterSeconds);
      }

      const availableForPreview = Math.max(
        0,
        Math.min(
          previewMaxConcurrent,
          maxConcurrent - reservedLiveSlots - liveInFlight,
        ),
      );
      if (previewInFlight >= availableForPreview) {
        throw new PreviewCapacityError("concurrency", 1);
      }

      previewInFlight += 1;
      previewTimestamps.push(current);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        previewInFlight = Math.max(0, previewInFlight - 1);
      };
    },

    snapshot(): LlmCapacitySnapshot {
      prune(now());
      return {
        liveInFlight,
        previewInFlight,
        previewCallsInWindow: previewTimestamps.length,
        maxConcurrent,
        reservedLiveSlots,
        previewMaxConcurrent,
        previewMaxPerMinute,
      };
    },
  };
}
