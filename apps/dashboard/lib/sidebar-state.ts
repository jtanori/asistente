export const SIDEBAR_STATE_COOKIE = "sidebar_state";
export const SIDEBAR_STATE_MAX_AGE_SECONDS = 604800;

/**
 * Server-read sidebar preference. Only an explicit `false` collapses the
 * desktop sidebar; missing or malformed values default to expanded.
 */
export function parseSidebarOpen(value: string | null | undefined): boolean {
  return value !== "false";
}

export function sidebarCookieValue(open: boolean): string {
  return open ? "true" : "false";
}
