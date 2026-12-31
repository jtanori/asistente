export const MARKETING_INQUIRY_RATE_LIMIT = {
  max: 5,
  windowMs: 60 * 60 * 1000,
} as const;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function resetMarketingInquiryRateLimitForTests(): void {
  buckets.clear();
}

export function enforceMarketingInquiryRateLimit(
  key: string,
  options: { max?: number; windowMs?: number; now?: number } = {},
): { allowed: boolean; retryAfterSeconds?: number } {
  const max = options.max ?? MARKETING_INQUIRY_RATE_LIMIT.max;
  const windowMs = options.windowMs ?? MARKETING_INQUIRY_RATE_LIMIT.windowMs;
  const now = options.now ?? Date.now();

  for (const [bucketKey, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(bucketKey);
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (current.count >= max) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true };
}

export function clientKeyFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}
