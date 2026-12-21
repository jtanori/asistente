import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, asc, count, eq, gt, or } from "drizzle-orm";
import {
  contacts,
  conversations,
  knowledgeItems,
  leads,
  messages,
  tenants,
} from "@ab/database";
import { z } from "zod";
import { writeAudit } from "../audit.ts";
import type { AppDeps } from "../app-types.ts";
import type { AuthContext } from "../types.ts";

const deleteSchema = z.object({
  /** Typed confirmation: the operator must retype the tenant slug. */
  confirm: z.string().min(1),
});

function authOf(request: { auth?: AuthContext }): AuthContext {
  if (!request.auth) throw new Error("authenticate preHandler did not run");
  return request.auth;
}

const MESSAGE_BATCH = 1000;

/**
 * Owner-only data endpoints (B8 / T-14).
 *
 * The export streams messages in id-ordered batches so a 100k-message tenant
 * never has to fit in memory; everything else is small enough to buffer.
 */
export function registerTenantRoutes(
  app: FastifyInstance,
  deps: AppDeps,
  authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>,
): void {
  app.register(
    async (api) => {
      api.addHook("preHandler", authenticate);

      api.get("/tenant/export", async (request, reply) => {
        const auth = authOf(request);
        if (auth.role !== "owner") {
          return reply.code(403).send({ error: "owner_only" });
        }

        const tenantRows = await deps.db
          .select()
          .from(tenants)
          .where(eq(tenants.id, auth.tenantId))
          .limit(1);
        const tenant = tenantRows[0] ?? null;

        const [knowledgeRows, contactRows, conversationRows, leadRows] = await Promise.all([
          deps.db.select().from(knowledgeItems).where(eq(knowledgeItems.tenantId, auth.tenantId)),
          deps.db.select().from(contacts).where(eq(contacts.tenantId, auth.tenantId)),
          deps.db.select().from(conversations).where(eq(conversations.tenantId, auth.tenantId)),
          deps.db.select().from(leads).where(eq(leads.tenantId, auth.tenantId)),
        ]);

        reply.hijack();
        reply.raw.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        const write = (chunk: string) => reply.raw.write(chunk);

        try {
          write(
            `{"tenant":${JSON.stringify(tenant)},"config":null,"knowledge":${JSON.stringify(
              knowledgeRows,
            )},"contacts":${JSON.stringify(contactRows)},"conversations":${JSON.stringify(
              conversationRows,
            )},"leads":${JSON.stringify(leadRows)},"messages":[`,
          );

          let cursorCreatedAt: Date | null = null;
          let cursorId = "";
          let first = true;

          for (;;) {
            const rows: Array<typeof messages.$inferSelect> = await deps.db
              .select()
              .from(messages)
              .where(
                and(
                  eq(messages.tenantId, auth.tenantId),
                  cursorCreatedAt
                    ? or(
                        gt(messages.createdAt, cursorCreatedAt),
                        and(eq(messages.createdAt, cursorCreatedAt), gt(messages.id, cursorId)),
                      )
                    : undefined,
                ),
              )
              .orderBy(asc(messages.createdAt), asc(messages.id))
              .limit(MESSAGE_BATCH);

            if (rows.length === 0) break;

            for (const row of rows) {
              write(`${first ? "" : ","}${JSON.stringify(row)}`);
              first = false;
            }

            const last = rows[rows.length - 1];
            if (!last || rows.length < MESSAGE_BATCH) break;
            cursorCreatedAt = last.createdAt;
            cursorId = last.id;
          }

          write("]}");
        } catch (error) {
          deps.logger.error({ err: error, tenantId: auth.tenantId }, "[ALERT] export failed");
          reply.raw.destroy(error instanceof Error ? error : new Error("export failed"));
          return reply;
        }

        reply.raw.end();

        await writeAudit(deps.db, {
          tenantId: auth.tenantId,
          actorUserId: auth.userId,
          action: "tenant.export",
          entityType: "tenant",
          entityId: auth.tenantId,
          actor: auth.userId,
        });

        return reply;
      });

      api.delete("/tenant/data", async (request, reply) => {
        const auth = authOf(request);
        if (auth.role !== "owner") {
          return reply.code(403).send({ error: "owner_only" });
        }

        const parsed = deleteSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply.code(400).send({ error: "confirmation_required" });
        }

        const tenantRows = await deps.db
          .select({ id: tenants.id, slug: tenants.slug })
          .from(tenants)
          .where(eq(tenants.id, auth.tenantId))
          .limit(1);
        const tenant = tenantRows[0];
        if (!tenant) {
          return reply.code(404).send({ error: "not_found" });
        }

        if (parsed.data.confirm !== tenant.slug) {
          return reply.code(400).send({ error: "confirmation_mismatch" });
        }

        const [messageRows, contactRows, leadRows, knowledgeRows] = await Promise.all([
          deps.db.select({ n: count() }).from(messages).where(eq(messages.tenantId, tenant.id)),
          deps.db.select({ n: count() }).from(contacts).where(eq(contacts.tenantId, tenant.id)),
          deps.db.select({ n: count() }).from(leads).where(eq(leads.tenantId, tenant.id)),
          deps.db
            .select({ n: count() })
            .from(knowledgeItems)
            .where(eq(knowledgeItems.tenantId, tenant.id)),
        ]);

        // Every child table is ON DELETE CASCADE — one statement deletes the
        // tenant's whole graph (config, knowledge, conversations, messages…).
        await deps.db.delete(tenants).where(eq(tenants.id, tenant.id));

        await writeAudit(deps.db, {
          // The tenant row is gone, so this event is deliberately unattributed.
          tenantId: null,
          actorUserId: auth.userId,
          action: "tenant.delete",
          entityType: "tenant",
          entityId: tenant.id,
          actor: auth.userId,
          details: {
            slug: tenant.slug,
            messages: messageRows[0]?.n ?? 0,
            contacts: contactRows[0]?.n ?? 0,
            leads: leadRows[0]?.n ?? 0,
            knowledgeItems: knowledgeRows[0]?.n ?? 0,
          },
        });

        deps.logger.info(
          { tenantId: tenant.id, slug: tenant.slug },
          "tenant.data deleted (owner request)",
        );

        return {
          ok: true,
          deleted: {
            messages: messageRows[0]?.n ?? 0,
            contacts: contactRows[0]?.n ?? 0,
            leads: leadRows[0]?.n ?? 0,
            knowledgeItems: knowledgeRows[0]?.n ?? 0,
          },
        };
      });
    },
    { prefix: "/api" },
  );
}
