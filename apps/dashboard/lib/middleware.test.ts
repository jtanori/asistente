import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";

function request(path: string, token?: string): NextRequest {
  const headers = token ? { cookie: `ab_token=${token}` } : undefined;
  return new NextRequest(`http://localhost${path}`, { headers });
}

describe("dashboard middleware auth gate", () => {
  it("allows public legal paths and trailing slashes without a session", () => {
    for (const path of ["/login", "/privacy-policy", "/terms", "/data-rights", "/terms/"]) {
      const response = middleware(request(path));
      expect(response.status, path).toBe(200);
    }
  });

  it("redirects protected paths to login with safe next and query preserved", () => {
    const response = middleware(request("/inbox?c=conv-1"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?next=%2Finbox%3Fc%3Dconv-1",
    );
  });

  it("keeps bare root redirect clean and normalizes trailing slash in next", () => {
    expect(middleware(request("/")).headers.get("location")).toBe("http://localhost/login");
    expect(middleware(request("/onboarding/")).headers.get("location")).toBe(
      "http://localhost/login?next=%2Fonboarding",
    );
    expect(middleware(request("/?c=conv-1")).headers.get("location")).toBe(
      "http://localhost/login?next=%2F%3Fc%3Dconv-1",
    );
  });

  it("redirects authenticated login to safe next or root", () => {
    expect(
      middleware(request("/login?next=%2Fprivacy-policy", "token")).headers.get("location"),
    ).toBe("http://localhost/privacy-policy");
    for (const unsafe of ["https%3A%2F%2Fevil.example", "%2F%2Fevil.example", "%2Flogin"]) {
      expect(
        middleware(request(`/login?next=${unsafe}`, "token")).headers.get("location"),
        unsafe,
      ).toBe("http://localhost/");
    }
  });
});
