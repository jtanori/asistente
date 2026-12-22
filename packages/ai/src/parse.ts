import type { z } from "zod";
import { AiResponseError } from "./client.ts";

export function parseStructuredOutput<Schema extends z.ZodType>(
  content: string | null | undefined,
  schema: Schema,
): z.output<Schema> {
  if (!content) {
    throw new AiResponseError("The model returned an empty response");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new AiResponseError("The model returned invalid JSON");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AiResponseError("The model returned an unexpected payload");
  }
  return parsed.data;
}
