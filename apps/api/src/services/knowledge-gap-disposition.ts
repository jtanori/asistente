import { createHash } from "node:crypto";

export type KnowledgeGapDispositionStatus = "resolved" | "dismissed" | "linked";

/**
 * Deterministic privacy-minimal key for a knowledge gap disposition.
 * Uses a NUL separator in the UTF-8 byte sequence, matching the SQL
 * `sha256(convert_to(...) || decode('00','hex') || convert_to(...))`
 * expression used when reading open gaps.
 */
export function knowledgeGapKey(
  normalizedQuestion: string,
  locale: string | null | undefined,
): string {
  return createHash("sha256")
    .update(`${normalizedQuestion}\0${locale ?? ""}`)
    .digest("hex");
}
