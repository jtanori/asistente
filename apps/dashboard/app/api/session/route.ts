import { NextResponse } from "next/server";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3001";
const MAX_AGE_SECONDS = 12 * 60 * 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "upstream_unavailable" }, { status: 503 });
  }

  if (response.status === 429) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  if (!response.ok) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }

  const data = (await response.json().catch(() => null)) as {
    token?: string;
    user?: unknown;
    mustChangePassword?: boolean;
  } | null;

  if (!data?.token) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }

  const result = NextResponse.json({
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
