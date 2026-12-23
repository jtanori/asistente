import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, eq } from "drizzle-orm";
import {
  analyzeLegalContent,
  legalContentPatchSchema,
  LEGAL_DOC_SLUGS,
  LEGAL_LOCALES,
} from "@ab/config";
import type { LegalContentAnalysis } from "@ab/config";
import { legalContent, users } from "@ab/database";
import { writeAudit } from "../audit.ts";
import type { AppDeps } from "../app-types.ts";
import {
  getLegalContentRow,
  LEGAL_ROW_ID,
  mergeLegalContent,
  parseStoredLegalContent,
} from "../services/legal-content-service.ts";

type PlatformUser = { userId: string; role: "admin" | "legal" };

function emptyAnalysis(): LegalContentAnalysis {
  return {
    unknown: [],
    unresolved: [],
    missingDocuments: [...LEGAL_DOC_SLUGS],
  };
}

async function requirePlatformUser(
  request: FastifyRequest,
  reply: FastifyReply,
  deps: AppDeps,
): Promise<PlatformUser | null> {
  const auth = request.auth;
  if (!auth) {
    await reply.code(401).send({ error: "unauthorized" });
    return null;
  }

  const rows = await deps.db
    .select({
      id: users.id,
      platformRole: users.platformRole,
      isActive: users.isActive,
    })
    .from(users)
    .where(and(eq(users.id, auth.userId), eq(users.tenantId, auth.tenantId)))
    .limit(1);
  const user = rows[0];
  if (!user || !user.isActive || !user.platformRole) {
    await reply.code(403).send({ error: "forbidden" });
    return null;
  }

  return { userId: user.id, role: user.platformRole };
}

function analysisIssues(analysis: LegalContentAnalysis) {
  const issues: Array<{ path: string; message: string }> = [];
  for (const item of analysis.unknown) {
    issues.push({
      path: `documents.${item.slug}.${item.locale}`,
      message: `unknown placeholder {{legal.${item.key}}}`,
    });
  }
  for (const item of analysis.unresolved) {
    issues.push({
      path: `documents.${item.slug}.${item.locale}`,
      message: `missing value for placeholder {{legal.${item.key}}}`,
    });
  }
  for (const slug of analysis.missingDocuments) {
    issues.push({
      path: `documents.${slug}`,
      message: "at least one language (es or en) is required",
    });
  }
  return issues;
}

export function registerLegalRoutes(
  app: FastifyInstance,
  deps: AppDeps,
  authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>,
): void {
  app.get("/api/public/legal", async (_request, reply) => {
    const row = await getLegalContentRow(deps.db);
    if (!row) return reply.code(404).send({ error: "not_found" });

    return {
      content: parseStoredLegalContent(row.content),
      status: row.status,
      approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  app.register(
    async (platform) => {
      platform.addHook("preHandler", authenticate);

      platform.get("/legal", async (request, reply) => {
        const user = await requirePlatformUser(request, reply, deps);
        if (!user) return;

        const row = await getLegalContentRow(deps.db);
        const content = row ? parseStoredLegalContent(row.content) : null;
        return {
          platformRole: user.role,
          content,
          status: row?.status ?? "draft",
          approvalMode: row?.approvalMode ?? null,
          approvedAt: row?.approvedAt ? row.approvedAt.toISOString() : null,
          approvedBy: row?.approvedBy ?? null,
          updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
          analysis: content ? analyzeLegalContent(content) : emptyAnalysis(),
        };
      });

      platform.put("/legal", { bodyLimit: 1_000_000 }, async (request, reply) => {
        const user = await requirePlatformUser(request, reply, deps);
        if (!user) return;

        const parsed = legalContentPatchSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply.code(422).send({
            error: "validation_failed",
            issues: parsed.error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            })),
          });
        }

        const changedDocs = parsed.data.documents
          ? LEGAL_DOC_SLUGS.filter((slug) => parsed.data.documents?.[slug]).map((slug) => ({
              slug,
              locales: LEGAL_LOCALES.filter(
                (locale) => parsed.data.documents?.[slug]?.[locale] !== undefined,
              ),
            }))
          : [];
        const now = new Date();

        const saved = await deps.db.transaction(async (tx) => {
          const existingRows = await tx
            .select({ content: legalContent.content })
            .from(legalContent)
            .where(eq(legalContent.id, LEGAL_ROW_ID))
            .limit(1);
          const existing = existingRows[0]
            ? parseStoredLegalContent(existingRows[0].content)
            : null;
          const content = mergeLegalContent(existing, parsed.data);
          const analysis = analyzeLegalContent(content);

          if (analysis.unknown.length > 0) {
            return { kind: "unknown" as const, analysis };
          }

          await tx
            .insert(legalContent)
            .values({
              id: LEGAL_ROW_ID,
              content,
              status: "draft",
              updatedAt: now,
              updatedBy: user.userId,
            })
            .onConflictDoUpdate({
              target: legalContent.id,
              set: {
                content,
                status: "draft",
                approvalMode: null,
                approvedAt: null,
                approvedBy: null,
                updatedAt: now,
                updatedBy: user.userId,
              },
            });

          await writeAudit(tx, {
            tenantId: null,
            actorUserId: user.userId,
            action: "legal_content.updated",
            entityType: "legal_content",
            entityId: LEGAL_ROW_ID,
            details: {
              settingsUpdated: parsed.data.settings !== undefined,
              documents: changedDocs,
              status: "draft",
            },
          });

          return { kind: "ok" as const, content, analysis };
        });

        if (saved.kind === "unknown") {
          return reply.code(422).send({
            error: "validation_failed",
            issues: saved.analysis.unknown.map((item) => ({
              path: `documents.${item.slug}.${item.locale}`,
              message: `unknown placeholder {{legal.${item.key}}}`,
            })),
            analysis: saved.analysis,
          });
        }

        return {
          ok: true,
          content: saved.content,
          status: "draft",
          analysis: saved.analysis,
          updatedAt: now.toISOString(),
        };
      });

      platform.post("/legal/approve", async (request, reply) => {
        const user = await requirePlatformUser(request, reply, deps);
        if (!user) return;

        const result = await deps.db.transaction(async (tx) => {
          const rows = await tx
            .select({ content: legalContent.content })
            .from(legalContent)
            .where(eq(legalContent.id, LEGAL_ROW_ID))
            .for("update");
          const row = rows[0];
          if (!row) return { kind: "missing" as const };

          const content = parseStoredLegalContent(row.content);
          const analysis = analyzeLegalContent(content);
          const issues = analysisIssues(analysis);
          if (issues.length > 0) {
            return { kind: "validation" as const, issues, analysis };
          }

          const approvalMode = user.role === "legal" ? "legal_reviewer" : "self_approved";
          const approvedAt = new Date();
          await tx
            .update(legalContent)
            .set({
              status: "approved",
              approvalMode,
              approvedAt,
              approvedBy: user.userId,
            })
            .where(eq(legalContent.id, LEGAL_ROW_ID));

          await writeAudit(tx, {
            tenantId: null,
            actorUserId: user.userId,
            action: "legal_content.approved",
            entityType: "legal_content",
            entityId: LEGAL_ROW_ID,
            details: { approvalMode, status: "approved" },
          });

          return { kind: "ok" as const, approvalMode, approvedAt };
        });

        if (result.kind === "missing") {
          return reply.code(409).send({ error: "no_legal_content" });
        }
        if (result.kind === "validation") {
          return reply
            .code(422)
            .send({ error: "validation_failed", issues: result.issues, analysis: result.analysis });
        }

        return {
          ok: true,
          status: "approved",
          approvalMode: result.approvalMode,
          approvedAt: result.approvedAt.toISOString(),
        };
      });
    },
    { prefix: "/api/platform" },
  );
}
