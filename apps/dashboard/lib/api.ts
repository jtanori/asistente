export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * All data fetching goes through the catch-all proxy at /api/backend/*.
 * On 401 the user is sent back to the login screen.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const hasBody = options.body !== undefined;

  const response = await fetch(`/api/backend/${path}`, {
    method,
    headers: hasBody ? { "content-type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  const data = await response.json().catch(() => null);

  if (response.status === 401) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload on auth change: this module has no router hook and every client cache must reset.
    window.location.href = "/login";
    throw new ApiError("unauthorized", 401, data);
  }

  // B5: this token was issued before the password was changed.
  if (response.status === 403 && (data as { error?: string } | null)?.error === "password_change_required") {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- same hard reset as the 401 branch above.
    window.location.href = "/cambiar-password";
    throw new ApiError("password_change_required", 403, data);
  }

  if (!response.ok) {
    throw new ApiError(`request failed with ${response.status}`, response.status, data);
  }

  return data as T;
}

export function issuesFromBody(error: unknown): Array<{ path: string; message: string }> {
  if (error instanceof ApiError && error.body && typeof error.body === "object") {
    const body = error.body as {
      issues?: Array<{ path?: unknown; message?: unknown }>;
    };
    if (Array.isArray(body.issues)) {
      return body.issues.map((issue) => {
        const path = Array.isArray(issue.path)
          ? issue.path.map(String).join(".")
          : typeof issue.path === "string"
            ? issue.path
            : issue.path === undefined || issue.path === null
              ? ""
              : String(issue.path);
        return {
          path,
          message:
            typeof issue.message === "string"
              ? issue.message
              : String(issue.message ?? ""),
        };
      });
    }
  }
  return [];
}

export function messageFromBody(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.body && typeof error.body === "object") {
    const body = error.body as { error?: string; message?: string };
    // C2: `outside_service_window` carries the full bilingual explanation in
    // `message`; the composer must render that text, not the bare error code.
    if (body.message) return body.message;
    if (body.error) return body.error;
  }
  return fallback;
}
