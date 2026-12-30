import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { eq } from "drizzle-orm";
import { compare, hashSync } from "bcryptjs";
import { users } from "@ab/database";
import { z } from "zod";
import { writeAudit } from "../audit.ts";
import { signToken } from "../auth.ts";
import type { AppDeps } from "../app-types.ts";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
});

const changePasswordSchema = z.object({
  email: z.string().trim().email().max(254),
  currentPassword: z.string().min(1).max(256),
  newPassword: z
    .string()
    .min(10, "la contraseña debe tener al menos 10 caracteres")
    .max(256),
});

/**
 * Compared against when the email does not exist, so response time cannot be
 * used to tell an account into existence. Precomputed once at module load.
 */
const DUMMY_HASH = hashSync("timing-equalizer-not-a-real-password", 10);

/** Login attempts per IP per minute (B4 — brute force). */
export const LOGIN_RATE_LIMIT = {
  max: 10,
  timeWindow: "1 minute",
};

export function registerAuthRoutes(app: FastifyInstance, deps: AppDeps): void {
  app.post(
    "/auth/login",
    { config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ error: "invalid_body" });
      }

      const rows = await deps.db
        .select()
        .from(users)
        .where(eq(users.email, parsed.data.email))
        .limit(1);

      const user = rows[0];
      // Always run one bcrypt comparison — same cost for known and unknown email.
      const passwordOk = await compare(
        parsed.data.password,
        user ? user.passwordHash : DUMMY_HASH,
      );

      if (!user || !passwordOk || !user.isActive) {
        await writeAudit(deps.db, {
          tenantId: user ? user.tenantId : null,
          action: "auth.login",
          entityType: "user",
          entityId: user ? user.id : null,
          actor: parsed.data.email,
          details: { result: "failure" },
        });
        return reply.code(401).send({ error: "invalid_credentials" });
      }

      const token = await signToken(
        {
          sub: user.id,
          tid: user.tenantId,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
        },
        deps.env.JWT_SECRET,
      );

      await writeAudit(deps.db, {
        tenantId: user.tenantId,
        actorUserId: user.id,
        action: "auth.login",
        entityType: "user",
        entityId: user.id,
        actor: user.email,
        details: { result: "success" },
      });

      return {
        token,
        mustChangePassword: user.mustChangePassword,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          platformRole: user.platformRole,
          tenantId: user.tenantId,
        },
      };
    },
  );

  // The dashboard proxy always prefixes with /api, so the same handler is
  // mounted on both paths (login itself stays at /auth/login by contract).
  const changePassword = async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = changePasswordSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(422).send({
          error: "validation_failed",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const rows = await deps.db
        .select()
        .from(users)
        .where(eq(users.email, parsed.data.email))
        .limit(1);

      const user = rows[0];
      const passwordOk = user
        ? await compare(String((request.body as { currentPassword?: string })?.currentPassword ?? ""), user.passwordHash)
        : await compare(parsed.data.currentPassword, DUMMY_HASH);

      if (!user || !passwordOk || !user.isActive) {
        await writeAudit(deps.db, {
          tenantId: user ? user.tenantId : null,
          action: "auth.change_password",
          entityType: "user",
          entityId: user ? user.id : null,
          actor: parsed.data.email,
          details: { result: "failure" },
        });
        return reply.code(401).send({ error: "invalid_credentials" });
      }

      await deps.db
        .update(users)
        .set({
          passwordHash: hashSync(parsed.data.newPassword, 10),
          mustChangePassword: false,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      await writeAudit(deps.db, {
        tenantId: user.tenantId,
        actorUserId: user.id,
        action: "auth.change_password",
        entityType: "user",
        entityId: user.id,
        actor: user.email,
        details: { result: "success" },
      });

      const token = await signToken(
        { sub: user.id, tid: user.tenantId, role: user.role, mustChangePassword: false },
        deps.env.JWT_SECRET,
      );

    return { ok: true, token };
  };

  app.post("/auth/change-password", { config: { rateLimit: LOGIN_RATE_LIMIT } }, changePassword);
  app.post("/api/auth/change-password", { config: { rateLimit: LOGIN_RATE_LIMIT } }, changePassword);
}
