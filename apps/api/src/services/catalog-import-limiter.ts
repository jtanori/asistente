export const CATALOG_IMPORT_RATE_LIMIT_MAX = 20;
export const CATALOG_IMPORT_RATE_LIMIT_WINDOW_MS = 60_000;

export interface CatalogImportRateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface CatalogImportRateLimiterOptions {
  max?: number;
  windowMs?: number;
  now?: () => number;
}

export function createCatalogImportRateLimiter(
  options: CatalogImportRateLimiterOptions = {},
) {
  const max = options.max ?? CATALOG_IMPORT_RATE_LIMIT_MAX;
  const windowMs = options.windowMs ?? CATALOG_IMPORT_RATE_LIMIT_WINDOW_MS;
  const now = options.now ?? (() => Date.now());
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return {
    check(key: string): CatalogImportRateLimitDecision {
      const current = now();
      if (buckets.size > 1000) {
        for (const [bucketKey, bucket] of buckets) {
          if (bucket.resetAt <= current) buckets.delete(bucketKey);
        }
      }
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= current) {
        bucket = { count: 0, resetAt: current + windowMs };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      if (bucket.count > max) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((bucket.resetAt - current) / 1000),
          ),
        };
      }
      return { allowed: true, retryAfterSeconds: 0 };
    },
    reset() {
      buckets.clear();
    },
  };
}
