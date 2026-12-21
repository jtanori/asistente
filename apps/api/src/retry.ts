export interface RetryOptions {
  /** Number of retries after the first attempt. */
  retries?: number;
  /** First backoff delay; doubles on every retry. */
  baseMs?: number;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Exponential backoff: baseMs, baseMs * 2, baseMs * 4, … */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 2;
  const baseMs = options.baseMs ?? 250;
  const shouldRetry = options.shouldRetry ?? (() => true);

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      const isLast = attempt >= retries;
      if (isLast || !shouldRetry(error, attempt)) throw error;
      await sleep(baseMs * 2 ** attempt);
    }
  }

  throw lastError;
}
