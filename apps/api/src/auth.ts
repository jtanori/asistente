import { SignJWT, jwtVerify } from "jose";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AuthContext } from "./types.ts";

const ISSUER = "ab-api";
const EXPIRES_IN = "12h";

export interface TokenClaims {
  sub: string;
  tid: string;
  role: string;
  mustChangePassword?: boolean;
}

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signToken(claims: TokenClaims, secret: string): Promise<string> {
  return new SignJWT({
    tid: claims.tid,
    role: claims.role,
    mustChangePassword: claims.mustChangePassword ?? false,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(EXPIRES_IN)
    .sign(key(secret));
}

export async function verifyToken(token: string, secret: string): Promise<AuthContext> {
  const { payload } = await jwtVerify(token, key(secret), { issuer: ISSUER });

  const userId = payload.sub;
  const tenantId = payload.tid;
  const role = payload.role;
  const mustChangePassword = payload.mustChangePassword === true;

  if (typeof userId !== "string" || typeof tenantId !== "string" || typeof role !== "string") {
    throw new Error("token is missing required claims");
  }

  return { userId, tenantId, role, mustChangePassword };
}

const EXPECTED_TENANT_HEADER = "x-ab-expected-tenant";
const EXPECTED_USER_HEADER = "x-ab-expected-user";
const SESSION_CHANGED_MESSAGE =
  "Tu sesión cambió. Recarga la página para continuar.";

function headerValue(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** preHandler factory: Bearer token → req.auth, otherwise 401. */
export function createAuthenticate(secret: string) {
  return async function authenticate(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const header = request.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      await reply.code(401).send({ error: "unauthorized" });
      return;
    }

    try {
      request.auth = await verifyToken(header.slice(7), secret);
    } catch {
      await reply.code(401).send({ error: "unauthorized" });
      return;
    }

    // B5: one guard for every authenticated route, no per-route wiring.
    if (request.auth.mustChangePassword) {
      await reply.code(403).send({ error: "password_change_required" });
      return;
    }

    // Dashboard session consistency: stale tabs send the tenant/user they
    // loaded; reject reads/writes if the cookie now belongs to another session.
    const expectedTenant = headerValue(request.headers[EXPECTED_TENANT_HEADER]);
    const expectedUser = headerValue(request.headers[EXPECTED_USER_HEADER]);
    if (expectedTenant !== null || expectedUser !== null) {
      if (expectedTenant === null || expectedUser === null) {
        await reply.code(400).send({ error: "invalid_session_precondition" });
        return;
      }
      if (
        expectedTenant !== request.auth.tenantId ||
        expectedUser !== request.auth.userId
      ) {
        await reply.code(409).send({
          error: "session_changed",
          message: SESSION_CHANGED_MESSAGE,
        });
      }
    }
  };
}
