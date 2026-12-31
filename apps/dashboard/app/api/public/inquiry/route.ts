import { NextResponse } from "next/server";
import {
  clientKeyFromHeaders,
  enforceMarketingInquiryRateLimit,
} from "@/lib/marketing-rate-limit";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:3001";
const MAX_BODY_BYTES = 12_000;

function jsonNoStore(body: unknown, status = 200): NextResponse {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false }> {
  const declaredLength = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { ok: false };
  }
  if (!request.body) return { ok: true, text: "" };

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { ok: true, text };
  } catch {
    return { ok: false };
  }
}

export async function POST(request: Request): Promise<Response> {
  const limit = enforceMarketingInquiryRateLimit(clientKeyFromHeaders(request.headers));
  if (!limit.allowed) {
    const response = jsonNoStore({ error: "rate_limited" }, 429);
    response.headers.set("Retry-After", String(limit.retryAfterSeconds ?? 60));
    return response;
  }

  const read = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (!read.ok) {
    return jsonNoStore({ error: "payload_too_large" }, 413);
  }
  const rawText = read.text;

  let raw: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonNoStore({ error: "invalid_body" }, 400);
    }
    raw = parsed as Record<string, unknown>;
  } catch {
    return jsonNoStore({ error: "invalid_json" }, 400);
  }

  // Forward only the inquiry schema fields; never arbitrary properties.
  const body: Record<string, unknown> = {
    name: typeof raw.name === "string" ? raw.name : "",
    businessName: typeof raw.businessName === "string" ? raw.businessName : "",
    email: typeof raw.email === "string" ? raw.email : "",
    phone: typeof raw.phone === "string" ? raw.phone : "",
    industry: typeof raw.industry === "string" ? raw.industry : "",
    message: typeof raw.message === "string" ? raw.message : "",
    locale: typeof raw.locale === "string" ? raw.locale : "es",
    consent: raw.consent === true,
    sourcePath: typeof raw.sourcePath === "string" ? raw.sourcePath : "",
    website: typeof raw.website === "string" ? raw.website : "",
  };

  try {
    const response = await fetch(`${API_BASE}/api/public/inquiry`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const text = await response.text();
    const contentType = response.headers.get("content-type") ?? "application/json; charset=utf-8";
    return new NextResponse(text, {
      status: response.status,
      headers: {
        "content-type": contentType,
        "cache-control": "no-store",
      },
    });
  } catch {
    return jsonNoStore({ error: "upstream_unavailable" }, 503);
  }
}
