import { describe, expect, it } from "vitest";
import {
  buildChangePasswordPath,
  buildLoginRedirectPath,
  normalizeAuthDestination,
  resolvePostLoginDestination,
} from "./auth-redirect";

describe("normalizeAuthDestination", () => {
  it("keeps valid internal paths with query and hash", () => {
    expect(normalizeAuthDestination("/settings?section=cuenta#avanzado")).toBe(
      "/settings?section=cuenta#avanzado",
    );
    expect(normalizeAuthDestination("/privacy-policy")).toBe("/privacy-policy");
  });

  it("rejects external, protocol-relative, malformed, and non-page destinations", () => {
    for (const value of [
      null,
      undefined,
      "",
      "   ",
      "settings",
      "https://evil.example/steal",
      "//evil.example/steal",
      "/\\evil.example/steal",
      "javascript:alert(1)",
      "/login",
      "/login?next=%2Fsettings",
      "/api/backend/me",
      "/_next/static/chunk.js",
      "/settings\nX-Injected: 1",
    ]) {
      expect(normalizeAuthDestination(value), String(value)).toBeNull();
    }
  });
});

describe("resolvePostLoginDestination", () => {
  it("returns safe next paths and falls back to root", () => {
    expect(resolvePostLoginDestination("/inbox?c=conv-1")).toBe("/inbox?c=conv-1");
    expect(resolvePostLoginDestination("https://evil.example")).toBe("/");
    expect(resolvePostLoginDestination("//evil.example")).toBe("/");
    expect(resolvePostLoginDestination(null)).toBe("/");
  });
});

describe("buildLoginRedirectPath", () => {
  it("omits next for the bare root path", () => {
    expect(buildLoginRedirectPath("/", "")).toBe("/login");
  });

  it("preserves protected path and query in next", () => {
    expect(buildLoginRedirectPath("/inbox", "?c=conv-1")).toBe(
      "/login?next=%2Finbox%3Fc%3Dconv-1",
    );
    expect(buildLoginRedirectPath("/", "?c=conv-1")).toBe(
      "/login?next=%2F%3Fc%3Dconv-1",
    );
  });
});

describe("buildChangePasswordPath", () => {
  it("preserves the email flow and safe next destination", () => {
    expect(buildChangePasswordPath("owner@demo.local")).toBe(
      "/cambiar-password?email=owner%40demo.local",
    );
    expect(buildChangePasswordPath("owner@demo.local", "/privacy-policy?x=1")).toBe(
      "/cambiar-password?email=owner%40demo.local&next=%2Fprivacy-policy%3Fx%3D1",
    );
  });

  it("drops invalid/default next destinations and supports email-less entry", () => {
    expect(buildChangePasswordPath("owner@demo.local", "https://evil.example")).toBe(
      "/cambiar-password?email=owner%40demo.local",
    );
    expect(buildChangePasswordPath("owner@demo.local", "/")).toBe(
      "/cambiar-password?email=owner%40demo.local",
    );
    expect(buildChangePasswordPath("", "/settings")).toBe(
      "/cambiar-password?next=%2Fsettings",
    );
    expect(buildChangePasswordPath()).toBe("/cambiar-password");
  });
});
