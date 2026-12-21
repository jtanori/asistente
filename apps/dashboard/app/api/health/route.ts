/**
 * Dependency-free liveness probe for the dashboard container healthcheck.
 * Public: middleware.ts excludes /api from the auth redirect.
 */
export function GET(): Response {
  return Response.json({ ok: true });
}
