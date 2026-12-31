import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  buildLoginRedirectPath,
  resolvePostLoginDestination,
} from "./lib/auth-redirect";
import {
  isPublicMarketingPath,
  normalizePathname,
} from "./lib/marketing-routes";
import {
  ONBOARDING_PASSWORD_CHANGE_PATH,
  ONBOARDING_ROOT_HEADER_VALUE,
  ONBOARDING_ROOT_REQUEST_HEADER,
  ONBOARDING_STATUS_PATH,
} from "./lib/onboarding-gate";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3001";
const ONBOARDING_STATUS_TIMEOUT_MS = 1500;

/**
 * Rutas accesibles sin sesión. Las páginas legales (/privacy-policy,
 * /terms, /data-rights) son públicas por requisito (LFPDPPP / aviso de
 * privacidad): un cliente final debe poder leerlas sin cuenta de operador.
 * La landing pública /open-source también es accesible sin sesión.
 * La raíz `/` se sirve sin sesión como landing pública mediante rewrite
 * interna a /landing; el resto exige la cookie ab_token.
 */
const PUBLIC_PATHS = new Set([
  "/login",
  "/open-source",
  "/privacy-policy",
  "/terms",
  "/data-rights",
]);

async function isOnboardingLocked(token: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}${ONBOARDING_STATUS_PATH}`, {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(ONBOARDING_STATUS_TIMEOUT_MS),
    });
    if (!response.ok) return true;
    const data = (await response.json().catch(() => null)) as
      | { complete?: unknown }
      | null;
    // Fail closed: only an explicit complete:true from the API unlocks the app.
    return data?.complete !== true;
  } catch {
    return true;
  }
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  const { pathname, search, searchParams } = request.nextUrl;
  // Trailing slashes are not part of the canonical route names (/terms/ must
  // not fall through to the login redirect).
  const normalizedPath = normalizePathname(pathname);
  const isPublicRoute =
    PUBLIC_PATHS.has(normalizedPath) || isPublicMarketingPath(normalizedPath);

  // /landing is an internal render target for the public root, never a second
  // public URL. Canonicalize direct requests (anonymous or signed in) to `/`.
  if (normalizedPath === "/landing") {
    return NextResponse.redirect(new URL(`/${search}`, request.url));
  }

  if (!token) {
    if (normalizedPath === "/") {
      return NextResponse.rewrite(new URL(`/landing${search}`, request.url));
    }
    if (!isPublicRoute) {
      const loginPath = buildLoginRedirectPath(pathname, search);
      return NextResponse.redirect(new URL(loginPath, request.url));
    }
    return NextResponse.next();
  }

  if (normalizedPath === "/login") {
    const destination = resolvePostLoginDestination(searchParams.get("next"));
    return NextResponse.redirect(new URL(destination, request.url));
  }

  if (
    normalizedPath === ONBOARDING_PASSWORD_CHANGE_PATH ||
    normalizedPath === "/settings" ||
    normalizedPath === "/help" ||
    normalizedPath === "/catalog" ||
    isPublicRoute
  ) {
    return NextResponse.next();
  }

  const sanitizedHeaders = new Headers(request.headers);
  sanitizedHeaders.delete(ONBOARDING_ROOT_REQUEST_HEADER);

  const onboardingLocked = await isOnboardingLocked(token);
  if (!onboardingLocked) {
    return normalizedPath === "/onboarding"
      ? NextResponse.next({ request: { headers: sanitizedHeaders } })
      : NextResponse.next();
  }

  if (normalizedPath === "/") {
    sanitizedHeaders.set(
      ONBOARDING_ROOT_REQUEST_HEADER,
      ONBOARDING_ROOT_HEADER_VALUE,
    );
    return NextResponse.rewrite(
      new URL(`/onboarding${search}`, request.url),
      { request: { headers: sanitizedHeaders } },
    );
  }

  // Onboarding is locked: every other auth-gated page redirects to `/`, which
  // serves onboarding until the gate is passed. Password change and public
  // legal pages are handled above.
  return NextResponse.redirect(new URL("/", request.url));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|marketing/).*)"],
  runtime: "nodejs",
};
