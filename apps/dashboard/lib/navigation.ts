/**
 * Full-page navigation for auth transitions (login, logout, forced password
 * change). Cookies set by Route Handlers (/api/session, /api/logout) do NOT
 * invalidate the App Router's client cache, so a soft `router.push()` can
 * reuse a pre-auth render/redirect. A document load always re-runs middleware
 * against the current cookie and resets every client cache.
 */
export function hardNavigate(to: string): void {
  window.location.href = to;
}
