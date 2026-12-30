import { NextResponse } from "next/server";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3001";
const MAX_AGE_SECONDS = 12 * 60 * 60;

function jsonNoStore(body: unknown, status = 200): NextResponse {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  const raw = (await request.json().catch(() => null)) as
    | { email?: unknown; password?: unknown }
    | null;
  const body = {
    email: typeof raw?.email === "string" ? raw.email : "",
    password: typeof raw?.password === "string" ? raw.password : "",
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return jsonNoStore({ error: "upstream_unavailable" }, 503);
  }

  if (response.status === 429) {
    return jsonNoStore({ error: "rate_limited" }, 429);
  }

  if (!response.ok) {
    return jsonNoStore({ error: "invalid_credentials" }, 401);
  }

  const data = (await response.json().catch(() => null)) as {
    token?: string;
    user?: unknown;
    mustChangePassword?: boolean;
  } | null;

  if (!data?.token) {
    return jsonNoStore({ error: "invalid_credentials" }, 401);
  }

  const result = jsonNoStore({
    ok: true,
    user: data.user ?? null,
    mustChangePassword: data.mustChangePassword ?? false,
  });
  result.cookies.set("ab_token", data.token, {
    httpOnly: true,
    sameSite: "lax",
    // H6: only send the token over TLS in production.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });

  return result;
}
