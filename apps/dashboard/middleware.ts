import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Rutas accesibles sin sesión. Las páginas legales (/privacy-policy,
 * /terms, /data-rights) son públicas por requisito (LFPDPPP / aviso de
 * privacidad): un cliente final debe poder leerlas sin cuenta de operador.
 * Todo lo demás exige el cookie ab_token.
 */
const PUBLIC_PATHS = new Set(["/login", "/privacy-policy", "/terms", "/data-rights"]);

export function middleware(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  const { pathname } = request.nextUrl;

  if (!token && !PUBLIC_PATHS.has(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (token && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
