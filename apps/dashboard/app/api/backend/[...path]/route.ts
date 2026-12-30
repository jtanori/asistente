import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3001";

type Context = { params: Promise<{ path: string[] }> };

async function forward(method: string, request: Request, context: Context): Promise<Response> {
  const { path } = await context.params;
  const token = (await cookies()).get("ab_token")?.value;

  if (!token) {
    const response = NextResponse.json({ error: "unauthorized" }, { status: 401 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const incoming = new URL(request.url);
  const target = `${API_BASE}/api/${path.join("/")}${incoming.search}`;
  const body = method === "GET" ? undefined : await request.text();

  const forwardedHeaders: Record<string, string> = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
  for (const header of ["x-ab-expected-tenant", "x-ab-expected-user"]) {
    const value = request.headers.get(header);
    if (value) forwardedHeaders[header] = value;
  }

  try {
    const response = await fetch(target, {
      method,
      headers: forwardedHeaders,
      body,
      cache: "no-store",
    });

    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch {
    const failed = NextResponse.json({ error: "upstream_unavailable" }, { status: 502 });
    failed.headers.set("Cache-Control", "no-store");
    return failed;
  }
}

export async function GET(request: Request, context: Context) {
  return forward("GET", request, context);
}

export async function POST(request: Request, context: Context) {
  return forward("POST", request, context);
}

export async function PATCH(request: Request, context: Context) {
  return forward("PATCH", request, context);
}

export async function PUT(request: Request, context: Context) {
  return forward("PUT", request, context);
}

export async function DELETE(request: Request, context: Context) {
  return forward("DELETE", request, context);
}
