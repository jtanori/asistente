const DEMO_WHATSAPP_ENV_KEYS = [
  "NEXT_PUBLIC_DEMO_WHATSAPP_NUMBER",
  "DEMO_WHATSAPP_NUMBER",
] as const;

/**
 * Normalize a public WhatsApp number to international digits only.
 *
 * Accepts common presentation formats (leading +, spaces, dashes, dots,
 * parentheses) and returns the wa.me digit string, or null when the value is
 * missing or does not look like an E.164-length phone number. Callers must
 * omit the external link when this returns null rather than rendering a dead
 * or fake WhatsApp destination.
 */
export function normalizeWhatsAppNumber(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Only allow phone-number punctuation around a single optional leading +.
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  // International format (E.164): 8–15 digits, country code cannot start with 0.
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return digits;
}

export function buildWhatsAppLink(
  number: string | null | undefined,
  message: string,
): string | null {
  const digits = normalizeWhatsAppNumber(number);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Read the public demo WhatsApp number at request time. Bracket access keeps
 * NEXT_PUBLIC_* reads from being frozen at build time, so the same immutable
 * dashboard image can be configured per environment (Railway/CI/local).
 */
export function getDemoWhatsAppNumber(): string | null {
  for (const key of DEMO_WHATSAPP_ENV_KEYS) {
    const value = process.env[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}
