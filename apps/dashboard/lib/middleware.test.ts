import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
import {
  ONBOARDING_ROOT_HEADER_VALUE,
  ONBOARDING_ROOT_REQUEST_HEADER,
  ONBOARDING_STATUS_PATH,
} from "./onboarding-gate";

function request(path: string, token?: string): NextRequest {
  const headers = token ? { cookie: `ab_token=${token}` } : undefined;
  return new NextRequest(`http://localhost${path}`, { headers });
}

function mockOnboardingStatus(complete: boolean) {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => ({ complete }),
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("dashboard middleware auth gate", () => {
  it("allows public paths and trailing slashes without a session", async () => {
    for (const path of [
      "/login",
      "/open-source",
      "/open-source/",
      "/privacy-policy",
      "/terms",
      "/data-rights",
      "/terms/",
      "/services",
      "/services/",
      "/en/services",
      "/en/services/",
      "/contact",
      "/en/contact",
    ]) {
      const response = await middleware(request(path));
      expect(response.status, path).toBe(200);
    }
  });

  it("redirects protected paths to login with safe next and query preserved", async () => {
    const response = await middleware(request("/inbox?c=conv-1"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?next=%2Finbox%3Fc%3Dconv-1",
    );
  });

  it("serves the public landing at / via an internal rewrite without a session", async () => {
    const root = await middleware(request("/"));
    expect(root.status).toBe(200);
    expect(root.headers.get("location")).toBeNull();
    expect(root.headers.get("x-middleware-rewrite")).toContain("/landing");

    const withQuery = await middleware(request("/?c=conv-1"));
    expect(withQuery.status).toBe(200);
    expect(withQuery.headers.get("location")).toBeNull();
    expect(withQuery.headers.get("x-middleware-rewrite")).toContain(
      "/landing?c=conv-1",
    );
  });

  it("canonicalizes direct /landing requests to /", async () => {
    const direct = await middleware(request("/landing"));
    expect(direct.status).toBe(307);
    expect(direct.headers.get("location")).toBe("http://localhost/");

    const trailing = await middleware(request("/landing/"));
    expect(trailing.status).toBe(307);
    expect(trailing.headers.get("location")).toBe("http://localhost/");

    const withQuery = await middleware(request("/landing?x=1"));
    expect(withQuery.status).toBe(307);
    expect(withQuery.headers.get("location")).toBe("http://localhost/?x=1");

    const signedIn = await middleware(request("/landing", "token"));
    expect(signedIn.status).toBe(307);
    expect(signedIn.headers.get("location")).toBe("http://localhost/");
  });

  it("normalizes trailing slash in login next and preserves protected deep links", async () => {
    expect(
      (await middleware(request("/onboarding/"))).headers.get("location"),
    ).toBe("http://localhost/login?next=%2Fonboarding");
    expect(
      (await middleware(request("/inbox?c=conv-1")))
        .headers.get("location"),
    ).toBe("http://localhost/login?next=%2Finbox%3Fc%3Dconv-1");
    for (const path of ["/en/unknown", "/en", "/es/services", "/services-extra"]) {
      expect(
        (await middleware(request(path))).headers.get("location"),
        path,
      ).toBe(`http://localhost/login?next=${encodeURIComponent(path)}`);
    }
  });

  it("redirects authenticated login to safe next or root", async () => {
    expect(
      (
        await middleware(
          request("/login?next=%2Fprivacy-policy", "token"),
        )
      ).headers.get("location"),
    ).toBe("http://localhost/privacy-policy");
    for (const unsafe of [
      "https%3A%2F%2Fevil.example",
      "%2F%2Fevil.example",
      "%2Flogin",
    ]) {
      expect(
        (
          await middleware(
            request(`/login?next=${unsafe}`, "token"),
          )
        ).headers.get("location"),
        unsafe,
      ).toBe("http://localhost/");
    }
  });
});

describe("dashboard middleware onboarding gate", () => {
  it("serves onboarding at / via rewrite when onboarding is locked", async () => {
    const fetchMock = mockOnboardingStatus(false);
    const response = await middleware(request("/?step=4", "token"));

    expect(fetchMock).toHaveBeenCalledWith(
      `http://localhost:3001${ONBOARDING_STATUS_PATH}`,
      expect.objectContaining({
        method: "GET",
        headers: { authorization: "Bearer token" },
        cache: "no-store",
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toContain(
      "/onboarding?step=4",
    );
    expect(
      response.headers.get(
        `x-middleware-request-${ONBOARDING_ROOT_REQUEST_HEADER}`,
      ),
    ).toBe(ONBOARDING_ROOT_HEADER_VALUE);
  });

  it("redirects other auth-gated pages to / while locked", async () => {
    mockOnboardingStatus(false);
    for (const path of [
      "/onboarding?step=4",
      "/assistant",
      "/settings/legal",
      "/inbox",
      "/leads",
      "/knowledge",
    ]) {
      const response = await middleware(request(path, "token"));
      expect(response.status, path).toBe(307);
      expect(response.headers.get("location"), path).toBe(
        "http://localhost/",
      );
    }
  });

  it("allows password change, settings prerequisite, help and public routes while locked", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const path of [
      "/cambiar-password?email=owner%40demo.local",
      "/settings",
      "/help",
      "/catalog",
      "/open-source",
      "/privacy-policy",
      "/terms",
      "/data-rights",
      "/services",
      "/en/services",
      "/contact",
      "/en/contact",
    ]) {
      const response = await middleware(request(path, "token"));
      expect(response.status, path).toBe(200);
      expect(response.headers.get("location"), path).toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();

    for (const [path, next] of [
      ["/settings", "%2Fsettings"],
      ["/help", "%2Fhelp"],
      ["/catalog", "%2Fcatalog"],
    ] as const) {
      const withoutToken = await middleware(request(path));
      expect(withoutToken.status, path).toBe(307);
      expect(withoutToken.headers.get("location"), path).toBe(
        `http://localhost/login?next=${next}`,
      );
    }
  });

  it("allows protected pages when onboarding is complete", async () => {
    const fetchMock = mockOnboardingStatus(true);
    for (const path of ["/", "/inbox", "/onboarding?step=4", "/assistant", "/knowledge", "/settings"]) {
      const response = await middleware(request(path, "token"));
      expect(response.status, path).toBe(200);
      expect(response.headers.get("location"), path).toBeNull();
      expect(response.headers.get("x-middleware-rewrite"), path).toBeNull();
    }
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("fails closed when the onboarding status probe is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    const root = await middleware(request("/", "token"));
    expect(root.status).toBe(200);
    expect(root.headers.get("x-middleware-rewrite")).toContain("/onboarding");
    expect(
      root.headers.get(
        `x-middleware-request-${ONBOARDING_ROOT_REQUEST_HEADER}`,
      ),
    ).toBe(ONBOARDING_ROOT_HEADER_VALUE);

    const other = await middleware(request("/assistant", "token"));
    expect(other.status).toBe(307);
    expect(other.headers.get("location")).toBe("http://localhost/");
  });

  it("fails closed on non-OK or malformed status responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => null })),
    );
    const nonOk = await middleware(request("/assistant", "token"));
    expect(nonOk.status).toBe(307);
    expect(nonOk.headers.get("location")).toBe("http://localhost/");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ complete: "yes" }) })),
    );
    const malformed = await middleware(request("/assistant", "token"));
    expect(malformed.status).toBe(307);
    expect(malformed.headers.get("location")).toBe("http://localhost/");
  });

  it("strips the root-surface request header on direct onboarding requests", async () => {
    mockOnboardingStatus(true);
    const response = await middleware(
      request("/onboarding?step=1", "token"),
    );
    expect(response.status).toBe(200);
    expect(
      response.headers.get(
        `x-middleware-request-${ONBOARDING_ROOT_REQUEST_HEADER}`,
      ),
    ).toBeNull();
  });
});
