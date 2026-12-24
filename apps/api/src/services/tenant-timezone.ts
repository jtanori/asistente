export const DEFAULT_TIME_ZONE = "America/Hermosillo";

export function normalizeTimeZone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  if (candidate.length === 0) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format();
    return candidate;
  } catch {
    return null;
  }
}

function publishedConfigTimeZone(config: unknown): unknown {
  if (!config || typeof config !== "object") return undefined;
  const business = (config as { business?: unknown }).business;
  if (!business || typeof business !== "object") return undefined;
  return (business as { timezone?: unknown }).timezone;
}

export function resolveTenantTimeZone(input: {
  publishedConfig?: unknown;
  defaultTimezone?: string | null;
}): string {
  const fromPublished = normalizeTimeZone(publishedConfigTimeZone(input.publishedConfig));
  if (fromPublished) return fromPublished;

  const fromDefault = normalizeTimeZone(input.defaultTimezone);
  if (fromDefault) return fromDefault;

  return DEFAULT_TIME_ZONE;
}
