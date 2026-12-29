import { expect, test } from "vitest";
import {
  parseSidebarOpen,
  sidebarCookieValue,
  SIDEBAR_STATE_COOKIE,
} from "./sidebar-state";

test("sidebar preference cookie name and values stay stable", () => {
  expect(SIDEBAR_STATE_COOKIE).toBe("sidebar_state");
  expect(sidebarCookieValue(true)).toBe("true");
  expect(sidebarCookieValue(false)).toBe("false");
});

test("only explicit false collapses the sidebar", () => {
  expect(parseSidebarOpen("false")).toBe(false);
  expect(parseSidebarOpen("true")).toBe(true);
  expect(parseSidebarOpen(undefined)).toBe(true);
  expect(parseSidebarOpen(null)).toBe(true);
  expect(parseSidebarOpen("")).toBe(true);
  expect(parseSidebarOpen("0")).toBe(true);
});
