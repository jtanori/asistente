const SECRET_KEY_PATTERN = /token|secret|password|authorization|api[_-]?key|credential/i;

export const REDACTED = "[REDACTED]";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function walk(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => walk(item));
  }

  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = SECRET_KEY_PATTERN.test(key) ? REDACTED : walk(item);
    }
    return result;
  }

  return value;
}

/** Deep-redacts any key matching token|secret|password|authorization|api[_-]?key|credential. */
export function redactSecrets<T>(input: T): T {
  return walk(input) as T;
}
