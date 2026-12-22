import { describe, expect, it } from "vitest";
import { metaErrorAction } from "./errors.ts";

describe("metaErrorAction", () => {
  it("maps known Meta error codes as number or string", () => {
    expect(metaErrorAction(131030)).toContain("allowlist");
    expect(metaErrorAction("131047")).toContain("24-hour");
    expect(metaErrorAction(" 131026 ")).toContain("not delivered");
    expect(metaErrorAction("190")).toContain("WHATSAPP_ACCESS_TOKEN");
  });

  it("returns undefined for unknown codes including inherited property names", () => {
    expect(metaErrorAction(999999)).toBeUndefined();
    expect(metaErrorAction("network_error")).toBeUndefined();
    expect(metaErrorAction("__proto__")).toBeUndefined();
    expect(metaErrorAction("constructor")).toBeUndefined();
    expect(metaErrorAction("toString")).toBeUndefined();
  });
});
