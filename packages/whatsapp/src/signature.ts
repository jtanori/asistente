import { createHmac, timingSafeEqual } from "node:crypto";

const PREFIX = "sha256=";
const HEX_256 = /^[0-9a-fA-F]{64}$/;

/**
 * Verifies Meta's X-Hub-Signature-256 header against the RAW request body.
 * Always return false for missing or malformed headers; never throws.
 */
export function verifySignature(
  rawBody: string | Buffer,
  signatureHeader: string | null | undefined,
  appSecret: string,
): boolean {
  if (typeof signatureHeader !== "string" || !appSecret) return false;

  const trimmed = signatureHeader.trim();
  if (!trimmed.startsWith(PREFIX)) return false;

  const provided = trimmed.slice(PREFIX.length);
  if (!HEX_256.test(provided)) return false;

  const body = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody;
  const expected = createHmac("sha256", appSecret).update(body).digest();
  const providedDigest = Buffer.from(provided.toLowerCase(), "hex");

  if (providedDigest.length !== expected.length) return false;
  return timingSafeEqual(providedDigest, expected);
}
