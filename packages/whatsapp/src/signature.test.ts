import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifySignature } from "./signature.ts";

const APP_SECRET = "topsecret-app-secret";
const RAW_BODY = JSON.stringify({ object: "whatsapp_business_account", entry: [] });

function sign(secret: string, body: string = RAW_BODY): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("verifySignature", () => {
  it("accepts a valid signature over the raw body", () => {
    expect(verifySignature(RAW_BODY, sign(APP_SECRET), APP_SECRET)).toBe(true);
  });

  it("accepts an uppercase hex digest", () => {
    const signature = sign(APP_SECRET);
    const upperHex = `${signature.slice(0, "sha256=".length)}${signature.slice("sha256=".length).toUpperCase()}`;
    expect(verifySignature(RAW_BODY, upperHex, APP_SECRET)).toBe(true);
  });

  it("rejects a signature made with a different secret", () => {
    expect(verifySignature(RAW_BODY, sign("other-secret"), APP_SECRET)).toBe(false);
  });

  it("rejects a signature when the body was tampered with", () => {
    const signature = sign(APP_SECRET);
    expect(verifySignature(`${RAW_BODY} `, signature, APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY.replace("entry", "entries"), signature, APP_SECRET)).toBe(false);
  });

  it("rejects missing or malformed headers without throwing", () => {
    expect(verifySignature(RAW_BODY, undefined, APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY, null, APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY, "", APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY, "sha256=", APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY, "sha256=not-hex", APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY, "sha1=abcdef", APP_SECRET)).toBe(false);
    expect(verifySignature(RAW_BODY, sign(APP_SECRET).slice(7), APP_SECRET)).toBe(false);
  });

  it("rejects when the app secret is empty", () => {
    expect(verifySignature(RAW_BODY, sign(""), "")).toBe(false);
  });

  it("works with a Buffer body", () => {
    expect(verifySignature(Buffer.from(RAW_BODY, "utf8"), sign(APP_SECRET), APP_SECRET)).toBe(true);
  });
});
