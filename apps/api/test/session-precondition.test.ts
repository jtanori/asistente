import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthenticate, signToken } from "../src/auth.ts";

const SECRET = "test-jwt-secret-0123456789-abcdefghijklmnop";
const TENANT_A = "tenant-a";
const TENANT_B = "tenant-b";
const USER_A = "user-a";

describe("authenticate expected-session precondition", () => {
  let app: FastifyInstance;
  let tokenA = "";
  let tokenMustChange = "";

  beforeAll(async () => {
    app = Fastify();
    const authenticate = createAuthenticate(SECRET);
    app.get("/test", { preHandler: authenticate }, async (request) => ({
      tenantId: request.auth?.tenantId,
      userId: request.auth?.userId,
    }));
    app.post("/test", { preHandler: authenticate }, async (request) => ({
      tenantId: request.auth?.tenantId,
      userId: request.auth?.userId,
    }));
    await app.ready();

    tokenA = await signToken({ sub: USER_A, tid: TENANT_A, role: "owner" }, SECRET);
    tokenMustChange = await signToken(
      {
        sub: USER_A,
        tid: TENANT_A,
        role: "owner",
        mustChangePassword: true,
      },
      SECRET,
    );
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it("allows requests without expected-session headers (legacy/API compatibility)", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/test",
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(response.statusCode).toBe(200);
  });

  it("allows matching tenant and user headers for reads and writes", async () => {
    const headers = {
      authorization: `Bearer ${tokenA}`,
      "x-ab-expected-tenant": TENANT_A,
      "x-ab-expected-user": USER_A,
    };
    const read = await app.inject({ method: "GET", url: "/test", headers });
    const write = await app.inject({ method: "POST", url: "/test", headers });
    expect(read.statusCode).toBe(200);
    expect(write.statusCode).toBe(200);
    expect(read.json()).toEqual({ tenantId: TENANT_A, userId: USER_A });
  });

  it("rejects tenant or user mismatches with 409 session_changed on reads and writes", async () => {
    const mismatchTenant = await app.inject({
      method: "GET",
      url: "/test",
      headers: {
        authorization: `Bearer ${tokenA}`,
        "x-ab-expected-tenant": TENANT_B,
        "x-ab-expected-user": USER_A,
      },
    });
    expect(mismatchTenant.statusCode).toBe(409);
    expect(mismatchTenant.json()).toMatchObject({
      error: "session_changed",
      message: "Tu sesión cambió. Recarga la página para continuar.",
    });

    const mismatchUser = await app.inject({
      method: "POST",
      url: "/test",
      headers: {
        authorization: `Bearer ${tokenA}`,
        "x-ab-expected-tenant": TENANT_A,
        "x-ab-expected-user": "another-user",
      },
    });
    expect(mismatchUser.statusCode).toBe(409);
    expect(mismatchUser.json()).toMatchObject({ error: "session_changed" });
  });

  it("rejects a partial expected-session header with 400", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/test",
      headers: {
        authorization: `Bearer ${tokenA}`,
        "x-ab-expected-tenant": TENANT_A,
      },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: "invalid_session_precondition" });
  });

  it("keeps password-change enforcement before the session precondition", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/test",
      headers: {
        authorization: `Bearer ${tokenMustChange}`,
        "x-ab-expected-tenant": TENANT_B,
        "x-ab-expected-user": "another-user",
      },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "password_change_required" });
  });
});
