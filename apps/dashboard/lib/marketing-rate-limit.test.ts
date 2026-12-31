import { afterEach, describe, expect, it } from "vitest";
import {
  clientKeyFromHeaders,
  enforceMarketingInquiryRateLimit,
  resetMarketingInquiryRateLimitForTests,
} from "./marketing-rate-limit";

afterEach(() => {
  resetMarketingInquiryRateLimitForTests();
});

describe("marketing inquiry rate limiter", () => {
  it("allows requests up to the limit and then blocks until the window resets", () => {
    const start = 1_000_000;
    for (let index = 0; index < 5; index += 1) {
      expect(enforceMarketingInquiryRateLimit("203.0.113.1", { now: start + index }).allowed).toBe(true);
    }
    const blocked = enforceMarketingInquiryRateLimit("203.0.113.1", { now: start + 10 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Independent clients do not consume each other's budget.
    expect(enforceMarketingInquiryRateLimit("203.0.113.2", { now: start + 10 }).allowed).toBe(true);
    // After the one-hour window a new request is allowed.
    expect(
      enforceMarketingInquiryRateLimit("203.0.113.1", { now: start + 60 * 60 * 1000 + 1 }).allowed,
    ).toBe(true);
  });

  it("derives a client key from proxy headers without trusting extra content", () => {
    expect(
      clientKeyFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" })),
    ).toBe("203.0.113.9");
    expect(clientKeyFromHeaders(new Headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientKeyFromHeaders(new Headers())).toBe("unknown");
  });
});
