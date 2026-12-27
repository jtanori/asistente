import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  buildLoginRedirectPath,
  resolvePostLoginDestination,
} from "./lib/auth-redirect";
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
 * Todo lo demás exige el cookie ab_token.
 */
const PUBLIC_PATHS = new Set(["/login", "/privacy-policy", "/terms", "/data-rights"]);

function requestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host");
  if (!host) return request.nextUrl.origin;
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const protocol =
    forwardedProto?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(/:$/, "");
  return `${protocol}://${host}`;
}

async function isOnboardingLocked(token: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}${ONBOARDING_STATUS_PATH}`, {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(ONBOARDING_STATUS_TIMEOUT_MS),
    });
    if (!response.ok) return false;
    const data = (await response.json().catch(() => null)) as
      | { complete?: unknown }
      | null;
    return data?.complete === false;
  } catch {
    // Fail open when the status probe is unavailable; client API calls remain
    // protected by the API auth boundary.
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  const { pathname, search, searchParams } = request.nextUrl;
  // Trailing slashes are not part of the canonical route names (/terms/ must
  // not fall through to the login redirect).
  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  if (!token && !PUBLIC_PATHS.has(normalizedPath)) {
    const loginPath = buildLoginRedirectPath(pathname, search);
    return NextResponse.redirect(new URL(loginPath, request.url));
  }

  if (!token) return NextResponse.next();

  if (normalizedPath === "/login") {
    const destination = resolvePostLoginDestination(searchParams.get("next"));
    return NextResponse.redirect(new URL(destination, request.url));
  }

  if (
    normalizedPath === ONBOARDING_PASSWORD_CHANGE_PATH ||
    PUBLIC_PATHS.has(normalizedPath)
  ) {
    return NextResponse.next();
  }

  const onboardingLocked = await isOnboardingLocked(token);
  if (!onboardingLocked) return NextResponse.next();

  const origin = requestOrigin(request);

  if (normalizedPath === "/") {
    const headers = new Headers(request.headers);
    headers.set(ONBOARDING_ROOT_REQUEST_HEADER, ONBOARDING_ROOT_HEADER_VALUE);
    return NextResponse.rewrite(new URL(`/onboarding${search}`, origin), {
      request: { headers },
    });
  }

  // Onboarding is locked: every other auth-gated page redirects to `/`, which
  // serves onboarding until the gate is passed. Password change and public
  // legal pages are handled above.
  return NextResponse.redirect(new URL("/", origin));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
  runtime: "nodejs",
};
