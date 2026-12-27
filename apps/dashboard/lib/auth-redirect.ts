export const DEFAULT_AUTH_DESTINATION = "/";
export const LOGIN_PATH = "/login";
export const CHANGE_PASSWORD_PATH = "/cambiar-password";

const INTERNAL_ORIGIN = "https://wasistant.invalid";

function normalizedPathname(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/**
 * Accept only same-origin, page-level relative destinations. Used for the
 * login `next` query parameter and the forced-password-change redirect.
 */
export function normalizeAuthDestination(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed !== value) return null;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;

  let url: URL;
  try {
    url = new URL(trimmed, INTERNAL_ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== INTERNAL_ORIGIN) return null;

  const path = normalizedPathname(url.pathname);
  if (path === LOGIN_PATH || path === "/api" || path.startsWith("/api/")) {
    return null;
  }
  if (path === "/_next" || path.startsWith("/_next/")) return null;

  return `${url.pathname}${url.search}${url.hash}`;
}

export function resolvePostLoginDestination(
  value: string | null | undefined,
): string {
  return normalizeAuthDestination(value) ?? DEFAULT_AUTH_DESTINATION;
}

export function buildLoginRedirectPath(pathname: string, search = ""): string {
  const normalized = normalizedPathname(pathname);
  const suffix = search && search !== "?" ? search : "";
  if (normalized === "/" && !suffix) return LOGIN_PATH;

  const params = new URLSearchParams();
  params.set("next", `${normalized}${suffix}`);
  return `${LOGIN_PATH}?${params.toString()}`;
}

export function buildChangePasswordPath(
  email?: string | null,
  next?: string | null,
): string {
  const params = new URLSearchParams();
  const trimmedEmail = typeof email === "string" ? email.trim() : "";
  if (trimmedEmail) params.set("email", trimmedEmail);
  const destination = normalizeAuthDestination(next);
  if (destination && destination !== DEFAULT_AUTH_DESTINATION) {
    params.set("next", destination);
  }
  const query = params.toString();
  return query ? `${CHANGE_PASSWORD_PATH}?${query}` : CHANGE_PASSWORD_PATH;
}
