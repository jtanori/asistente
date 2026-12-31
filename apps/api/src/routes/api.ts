import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { InvalidTransitionError } from "@ab/core";
import { validateDraftConfig, validatePublishConfig } from "@ab/config";
import {
  catalogItems,
  configVersions,
  contacts,
  conversations,
  events,
  knowledgeGapDispositions,
  knowledgeItems,
  leads,
  messages,
  tenants,
  users,
} from "@ab/database";
import { writeAudit, type AuditEntry } from "../audit.ts";
import { ConflictError, NotFoundError, OutsideServiceWindowError } from "../errors.ts";
import { SERVICE_WINDOW_MESSAGE } from "../copy.ts";
import type { AppDeps } from "../app-types.ts";
import type { AuthContext } from "../types.ts";
import { sendStaffMessage } from "../services/reply-sender.ts";
import { getDashboardHealth } from "../services/dashboard-health-service.ts";
import {
  PREVIEW_HISTORY_CHARS_MAX,
  PREVIEW_HISTORY_MAX,
  PREVIEW_TEXT_MAX,
  PreviewConfigUnavailableError,
  PreviewDraftValidationError,
  buildPreviewTurn,
  createPreviewRateLimiter,
} from "../services/assistant-preview.ts";
import { PreviewCapacityError } from "../services/llm-capacity.ts";
import {
  analyzeCatalogCsv,
  catalogCsvDataToValues,
  planCatalogCsvImport,
  type CatalogCsvDuplicatePolicy,
  type CatalogCsvFailure,
} from "../services/catalog-csv.ts";
import { createCatalogImportRateLimiter } from "../services/catalog-import-limiter.ts";
import { knowledgeGapKey } from "../services/knowledge-gap-disposition.ts";
import { normalizeKnowledgeGapQuestion } from "../services/knowledge-gap-service.ts";
import { resolveTenantTimeZone } from "../services/tenant-timezone.ts";
import {
  AuditWriteError,
  isContainmentKnowledgeChange,
  logAuditFailure,
  makeAuditFailureRecord,
  recordAuditFailureEventInSavepoint,
  writeAuditInSavepoint,
  type AuditFailureEventResult,
  type AuditFailureRecord,
} from "../services/knowledge-audit.ts";
import { z } from "zod";

const ownerValues = ["automated", "handoff_requested", "human_owned"] as const;
const conversationStatusValues = ["open", "closed"] as const;
const leadStatusValues = ["new", "contacted", "converted", "lost"] as const;

const conversationsQuerySchema = z.object({
  owner: z.enum(ownerValues).optional(),
  status: z.enum(conversationStatusValues).optional(),
});

const leadsQuerySchema = z.object({
  status: z.enum(leadStatusValues).optional(),
});

const knowledgeQuerySchema = z.object({
  locale: z.enum(["es", "en"]).optional(),
  status: z.enum(["active", "draft", "published", "archived"]).optional(),
});

const staffMessageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});

const leadStatusSchema = z.object({
  status: z.enum(leadStatusValues).optional(),
  action: z.enum(["confirm", "propose_time", "decline"]).optional(),
  proposedTime: z.string().trim().min(1).max(16).optional(),
});

const createKnowledgeSchema = z.object({
  locale: z.enum(["es", "en"]),
  category: z.string().trim().min(1).max(48),
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(4000),
  status: z.enum(["draft", "published"]).optional(),
  pairId: z.string().uuid().optional(),
});

const patchKnowledgeSchema = createKnowledgeSchema.omit({ pairId: true }).partial().extend({
  expectedUpdatedAt: z.string().datetime().optional(),
});

const knowledgeGapsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

const knowledgeGapDispositionSchema = z.object({
  normalizedQuestion: z.string().trim().min(1),
  locale: z.preprocess(
    (value) => (value === "" ? null : value),
    z.enum(["es", "en"]).nullable(),
  ),
  disposition: z.enum(["resolved", "dismissed", "linked"]),
  knowledgeItemId: z.string().uuid().optional(),
});

const catalogTagListSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(30)
  .transform((items) => Array.from(new Set(items)));

const catalogOptionalText = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

function isCalendarDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

const catalogSeasonalDateSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isCalendarDate, "must be a valid calendar date")
    .nullable()
    .optional(),
);

const catalogPriceSchema = z
  .number()
  .finite()
  .min(0)
  .max(9_999_999)
  .nullable()
  .optional();

const catalogImportPreviewSchema = z.object({
  csv: z.string().min(1),
  duplicatePolicy: z.enum(["skip", "append", "merge"]).optional(),
});

const catalogImportCommitSchema = z.object({
  csv: z.string().min(1),
  duplicatePolicy: z.enum(["skip", "append", "merge"]).default("skip"),
  defaultCurrency: z.string().trim().regex(/^[A-Z]{3}$/),
});

const catalogBulkAvailabilitySchema = z.object({
  ids: z
    .array(z.string().uuid())
    .min(1)
    .max(100)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "ids must be unique",
    ),
  available: z.boolean(),
});

const catalogItemFields = {
  name: z.string().trim().min(1).max(120),
  description: catalogOptionalText(1000),
  category: z.string().trim().min(1).max(48),
  price: catalogPriceSchema,
  currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(),
  available: z.boolean().optional(),
  servicePeriod: catalogOptionalText(64),
  dietaryTags: catalogTagListSchema.optional(),
  allergens: catalogTagListSchema.optional(),
  allergensReviewed: z.boolean().optional(),
  seasonalUntil: catalogSeasonalDateSchema,
};

const createCatalogItemSchema = z.object(catalogItemFields);
const patchCatalogItemSchema = z
  .object({
    name: catalogItemFields.name.optional(),
    description: catalogItemFields.description,
    category: catalogItemFields.category.optional(),
    price: catalogItemFields.price,
    currency: catalogItemFields.currency,
    available: catalogItemFields.available,
    servicePeriod: catalogItemFields.servicePeriod,
    dietaryTags: catalogItemFields.dietaryTags,
    allergens: catalogItemFields.allergens,
    allergensReviewed: catalogItemFields.allergensReviewed,
    seasonalUntil: catalogItemFields.seasonalUntil,
  })
  .refine((value) => Object.keys(value).length > 0, "at least one field is required");

function serializeCatalogItem(row: typeof catalogItems.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    price: row.priceCents === null ? null : row.priceCents / 100,
    currency: row.currency,
    available: row.available,
    servicePeriod: row.servicePeriod,
    dietaryTags: row.dietaryTags,
    allergens: row.allergens,
    allergensReviewed: row.allergensReviewed,
    seasonalUntil: row.seasonalUntil,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const draftSchema = z.object({ config: z.unknown() });

const previewHistorySchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(PREVIEW_TEXT_MAX),
});

const previewSchema = z
  .object({
    text: z.string().trim().min(1).max(PREVIEW_TEXT_MAX),
    history: z.array(previewHistorySchema).max(PREVIEW_HISTORY_MAX).default([]),
  })
  .refine(
    (value) =>
      value.history.reduce((sum, item) => sum + item.content.length, 0) <=
      PREVIEW_HISTORY_CHARS_MAX,
    {
      path: ["history"],
      message: `history must total at most ${PREVIEW_HISTORY_CHARS_MAX} characters`,
    },
  );

function authOf(request: FastifyRequest): AuthContext {
  if (!request.auth) throw new Error("authenticate preHandler did not run");
  return request.auth;
}



async function notFound(reply: FastifyReply): Promise<FastifyReply> {
  return reply.code(404).send({ error: "not_found" });
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function serializeKnowledgeItem(row: typeof knowledgeItems.$inferSelect) {
  return {
    id: row.id,
    pairId: row.pairId,
    locale: row.locale,
    category: row.category,
    question: row.question,
    answer: row.answer,
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function reservationFromLead(
  payload: Record<string, unknown>,
  reservation: Record<string, unknown>,
  contactName: string | null,
) {
  const str = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value.trim() : null;
  const num = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value)
      ? value
      : typeof value === "string" && value.trim() && Number.isFinite(Number(value))
        ? Number(value)
        : null;
  const merged = { ...payload, ...reservation };
  const date = str(merged.date);
  const time = str(merged.time ?? merged.datetime);
  const partySize = num(merged.partySize ?? merged.party_size);
  const name = str(merged.name) ?? contactName;
  return {
    name,
    date,
    time,
    partySize,
    service: str(merged.service),
    area: str(merged.area ?? merged.seating),
    notes: str(merged.notes),
    proposedTime: str(merged.proposedTime),
    complete: Boolean(name && date && time && partySize),
  };
}

function serializeLead(
  row: {
    id: string;
    status: string;
    payload: Record<string, unknown>;
    reservation: Record<string, unknown>;
    statusHistory: Array<Record<string, unknown>>;
    createdAt: Date;
    contactName: string | null;
    phone: string;
  },
) {
  return {
    id: row.id,
    status: row.status,
    payload: row.payload,
    reservation: reservationFromLead(row.payload, row.reservation, row.contactName),
    complete: reservationFromLead(row.payload, row.reservation, row.contactName).complete,
    statusHistory: row.statusHistory,
    createdAt: row.createdAt.toISOString(),
    contactName: row.contactName,
    phone: row.phone,
  };
}

export function registerApiRoutes(
  app: FastifyInstance,
  deps: AppDeps,
  authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>,
): void {
  const { db } = deps;
  const previewRateLimiter = createPreviewRateLimiter();
  const catalogImportRateLimiter = createCatalogImportRateLimiter();

  async function loadCatalogImportContext(tenantId: string) {
    const [existingItems, configRows] = await Promise.all([
      db
        .select({
          id: catalogItems.id,
          name: catalogItems.name,
          category: catalogItems.category,
        })
        .from(catalogItems)
        .where(eq(catalogItems.tenantId, tenantId)),
      db
        .select({
          config: configVersions.config,
          status: configVersions.status,
          version: configVersions.version,
        })
        .from(configVersions)
        .where(eq(configVersions.tenantId, tenantId))
        .orderBy(desc(configVersions.version))
        .limit(2),
    ]);
    const chosen =
      configRows.find((row) => row.status === "draft") ??
      configRows.find((row) => row.status === "published");
    let defaultCurrency = "MXN";
    if (chosen) {
      const validated = validateDraftConfig(chosen.config);
      if (validated.ok) {
        defaultCurrency = validated.config.business.currency ?? "MXN";
      }
    }
    return { existingItems, defaultCurrency };
  }

  function catalogImportFailureReply(
    reply: FastifyReply,
    failure: CatalogCsvFailure,
  ) {
    if (failure.kind === "too_large") {
      return reply
        .code(413)
        .send({ error: "import_too_large", issues: failure.issues });
    }
    return reply
      .code(422)
      .send({ error: "import_invalid", issues: failure.issues });
  }

  function checkCatalogImportRateLimit(
    reply: FastifyReply,
    auth: AuthContext,
  ): boolean {
    const limit = catalogImportRateLimiter.check(
      `${auth.tenantId}:${auth.userId}`,
    );
    if (limit.allowed) return true;
    void reply
      .code(429)
      .header("retry-after", String(limit.retryAfterSeconds))
      .send({ error: "too_many_requests", message: "too many requests" });
    return false;
  }

  app.register(
    async (api) => {
      api.addHook("preHandler", authenticate);

      /* ---------------------------------------------------------- account */

      api.get("/onboarding/status", async (request) => {
        const auth = authOf(request);
        const rows = await db
          .select({ onboardingCompletedAt: tenants.onboardingCompletedAt })
          .from(tenants)
          .where(eq(tenants.id, auth.tenantId))
          .limit(1);
        return { complete: Boolean(rows[0]?.onboardingCompletedAt) };
      });

      api.post("/onboarding/complete", async (request, reply) => {
        const auth = authOf(request);
        const result = await db.transaction(async (tx) => {
          const published = await tx
            .select({ id: configVersions.id })
            .from(configVersions)
            .where(
              and(
                eq(configVersions.tenantId, auth.tenantId),
                eq(configVersions.status, "published"),
              ),
            )
            .limit(1);
          if (published.length === 0) return { ok: false as const };

          const updated = await tx
            .update(tenants)
            .set({ onboardingCompletedAt: new Date() })
            .where(
              and(
                eq(tenants.id, auth.tenantId),
                isNull(tenants.onboardingCompletedAt),
              ),
            )
            .returning({
              onboardingCompletedAt: tenants.onboardingCompletedAt,
            });

          if (updated.length > 0) {
            await writeAudit(tx, {
              tenantId: auth.tenantId,
              actorUserId: auth.userId,
              action: "onboarding.completed",
              entityType: "tenant",
              entityId: auth.tenantId,
            });
          }

          const rows =
            updated.length > 0
              ? updated
              : await tx
                  .select({
                    onboardingCompletedAt: tenants.onboardingCompletedAt,
                  })
                  .from(tenants)
                  .where(eq(tenants.id, auth.tenantId))
                  .limit(1);
          return {
            ok: true as const,
            complete: Boolean(rows[0]?.onboardingCompletedAt),
          };
        });

        if (!result.ok) {
          return reply.code(409).send({ error: "onboarding_incomplete" });
        }
        return { ok: true, complete: result.complete };
      });

      api.get("/me", async (request) => {
        const auth = authOf(request);
        const publishedConfigQuery = db
          .select({ config: configVersions.config })
          .from(configVersions)
          .where(
            and(
              eq(configVersions.tenantId, auth.tenantId),
              eq(configVersions.status, "published"),
            ),
          )
          .orderBy(desc(configVersions.version))
          .limit(1)
          .catch((error: unknown) => {
            // Timezone enrichment is presentation-only; never fail account and
            // session bootstrap if the published-config read is unavailable.
            deps.logger.warn(
              {
                tenantId: auth.tenantId,
                errorName: error instanceof Error ? error.name : "unknown",
              },
              "me timezone lookup failed",
            );
            return [];
          });

        const [rows, publishedRows] = await Promise.all([
          db
            .select({
              id: users.id,
              email: users.email,
              fullName: users.fullName,
              role: users.role,
              platformRole: users.platformRole,
              tenantId: users.tenantId,
              tenantName: tenants.name,
              defaultTimezone: tenants.defaultTimezone,
            })
            .from(users)
            .innerJoin(tenants, eq(users.tenantId, tenants.id))
            .where(and(eq(users.id, auth.userId), eq(users.tenantId, auth.tenantId)))
            .limit(1),
          publishedConfigQuery,
        ]);

        const row = rows[0];
        if (!row) return { user: null };
        const { defaultTimezone, ...user } = row;
        return {
          user: {
            ...user,
            tenantTimezone: resolveTenantTimeZone({
              publishedConfig: publishedRows[0]?.config,
              defaultTimezone,
            }),
          },
        };
      });

      /* --------------------------------------------------------- dashboard */

      api.get("/dashboard/summary", async (request) => {
        const { tenantId } = authOf(request);

        // §3.1: one statement instead of six round trips (conditional subqueries).
        const rows = await deps.db.execute(sql`
          select
            (select count(*)::int from conversations
              where tenant_id = ${tenantId} and status = 'open') as open_conversations,
            (select count(*)::int from conversations
              where tenant_id = ${tenantId} and status = 'open' and owner = 'automated') as automated_conversations,
            (select count(*)::int from conversations
              where tenant_id = ${tenantId} and status = 'open'
                and owner in ('handoff_requested', 'human_owned')) as active_handoffs,
            (select count(*)::int from leads
              where tenant_id = ${tenantId} and status = 'new') as new_leads,
            (select count(*)::int from messages m
              join conversations c on c.id = m.conversation_id
              where c.tenant_id = ${tenantId} and m.status = 'failed') as failed_messages,
            (select count(*)::int from leads l
              left join contacts lc on lc.id = l.contact_id
              where l.tenant_id = ${tenantId}
                and l.status in ('new', 'contacted')
                and coalesce(
                  nullif(btrim(l.reservation->>'name'), ''),
                  nullif(btrim(l.payload->>'name'), ''),
                  nullif(btrim(lc.name), '')
                ) is not null
                and nullif(btrim((l.payload || l.reservation)->>'date'), '') is not null
                and coalesce(
                  nullif(btrim((l.payload || l.reservation)->>'time'), ''),
                  nullif(btrim((l.payload || l.reservation)->>'datetime'), '')
                ) is not null
                and coalesce(
                  nullif(btrim((l.payload || l.reservation)->>'partySize'), ''),
                  nullif(btrim((l.payload || l.reservation)->>'party_size'), '')
                ) ~ '^[0-9]+([.][0-9]+)?$') as pending_reservations,
            (select count(*)::int from (
              select 1
              from (
                select e.payload->>'normalizedQuestion' as normalized_question,
                       e.payload->>'locale' as locale,
                       max(e.occurred_at) as last_seen,
                       encode(sha256(
                         convert_to(coalesce(e.payload->>'normalizedQuestion', ''), 'UTF8')
                         || decode('00', 'hex')
                         || convert_to(coalesce(e.payload->>'locale', ''), 'UTF8')
                       ), 'hex') as gap_key
                from events e
                where e.tenant_id = ${tenantId}
                  and e.type = 'knowledge.gap'
                  and e.occurred_at >= now() - interval '30 days'
                group by 1, 2, 4
              ) gap_groups
              left join knowledge_gap_dispositions d
                on d.tenant_id = ${tenantId}
               and d.gap_key = gap_groups.gap_key
              where d.id is null or gap_groups.last_seen > d.resolved_at
            ) gap_rows) as knowledge_gaps,
            (select count(*)::int from knowledge_items k
              where k.tenant_id = ${tenantId} and k.status = 'draft') as knowledge_drafts,
            (select extract(epoch from max(e.created_at)) * 1000 from events e
              where e.tenant_id = ${tenantId}) as last_event_ms
        `);

        const row = (rows[0] ?? {}) as Record<string, unknown>;
        const lastEventMs = row.last_event_ms === null || row.last_event_ms === undefined
          ? null
          : Number(row.last_event_ms);

        return {
          openConversations: Number(row.open_conversations ?? 0),
          automatedConversations: Number(row.automated_conversations ?? 0),
          activeHandoffs: Number(row.active_handoffs ?? 0),
          newLeads: Number(row.new_leads ?? 0),
          failedMessages: Number(row.failed_messages ?? 0),
          pendingReservations: Number(row.pending_reservations ?? 0),
          knowledgeGaps: Number(row.knowledge_gaps ?? 0),
          knowledgeDrafts: Number(row.knowledge_drafts ?? 0),
          lastEventAt: lastEventMs ? new Date(lastEventMs).toISOString() : null,
        };
      });

      api.get("/dashboard/health", async (request, reply) => {
        const { tenantId } = authOf(request);
        try {
          return await getDashboardHealth({ db: deps.db, env: deps.env }, tenantId);
        } catch (error) {
          deps.logger.error(
            { tenantId, errorName: error instanceof Error ? error.name : "unknown" },
            "dashboard health failed",
          );
          return reply.code(503).send({
            error: "health_unavailable",
            checkedAt: new Date().toISOString(),
          });
        }
      });

      api.post("/assistant/preview", async (request, reply) => {
        const auth = authOf(request);
        const limit = previewRateLimiter.check(`${auth.tenantId}:${auth.userId}`);
        if (!limit.allowed) {
          return reply
            .code(429)
            .header("retry-after", String(limit.retryAfterSeconds))
            .send({ error: "too_many_requests", message: "too many requests" });
        }

        const parsed = previewSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply
            .code(422)
            .send({ error: "validation_failed", issues: parsed.error.issues });
        }

        const startedAt = Date.now();
        try {
          const result = await buildPreviewTurn(
            {
              db: deps.db,
              configService: deps.configService,
              ai: deps.ai,
              capacity: deps.llmCapacity,
            },
            {
              tenantId: auth.tenantId,
              text: parsed.data.text,
              history: parsed.data.history,
            },
          );
          deps.logger.info(
            {
              tenantId: auth.tenantId,
              tier: result.tier,
              configSource: result.context.configSource,
              answerType: result.answerType,
              durationMs: Date.now() - startedAt,
            },
            "assistant.preview",
          );
          return result;
        } catch (error) {
          if (error instanceof PreviewCapacityError) {
            deps.logger.warn(
              {
                tenantId: auth.tenantId,
                reason: error.reason,
                retryAfterSeconds: error.retryAfterSeconds,
              },
              "assistant.preview_capacity_rejected",
            );
            return reply
              .code(429)
              .header("retry-after", String(error.retryAfterSeconds))
              .send({
                error: "preview_capacity_exceeded",
                message: "preview capacity temporarily unavailable",
              });
          }
          if (error instanceof PreviewConfigUnavailableError) {
            return reply.code(409).send({ error: "config_unavailable" });
          }
          if (error instanceof PreviewDraftValidationError) {
            return reply.code(422).send({ error: "validation_failed", issues: error.issues });
          }
          deps.logger.warn(
            {
              tenantId: auth.tenantId,
              errorName: error instanceof Error ? error.name : "unknown",
              durationMs: Date.now() - startedAt,
            },
            "assistant.preview_failed",
          );
          return reply.code(502).send({ error: "preview_failed" });
        }
      });

      /* ----------------------------------------------------- conversations */

      api.get("/conversations", async (request) => {
        const { tenantId } = authOf(request);
        const query = conversationsQuerySchema.parse(request.query ?? {});

        const rows = await db
          .select({
            id: conversations.id,
            owner: conversations.owner,
            status: conversations.status,
            lastMessageAt: conversations.lastMessageAt,
            updatedAt: conversations.updatedAt,
            contactName: contacts.name,
            phone: contacts.phone,
          })
          .from(conversations)
          .innerJoin(contacts, eq(conversations.contactId, contacts.id))
          .where(
            and(
              eq(conversations.tenantId, tenantId),
              query.owner ? eq(conversations.owner, query.owner) : undefined,
              query.status ? eq(conversations.status, query.status) : undefined,
            ),
          )
          .orderBy(desc(conversations.lastMessageAt))
          .limit(100);

        const ids = rows.map((row) => row.id);
        const previews = new Map<string, { body: string; createdAt: Date }>();

        if (ids.length > 0) {
          // Newest first: the first row seen per conversation is its last message.
          const recent = await db
            .select({
              conversationId: messages.conversationId,
              body: messages.body,
              createdAt: messages.createdAt,
            })
            .from(messages)
            .where(inArray(messages.conversationId, ids))
            .orderBy(desc(messages.createdAt))
            .limit(1000);

          for (const row of recent) {
            if (!previews.has(row.conversationId)) {
              previews.set(row.conversationId, { body: row.body, createdAt: row.createdAt });
            }
          }
        }

        return {
          conversations: rows.map((row) => ({
            id: row.id,
            owner: row.owner,
            status: row.status,
            lastMessageAt: row.lastMessageAt ? row.lastMessageAt.toISOString() : null,
            contactName: row.contactName,
            phone: row.phone,
            lastMessage: previews.get(row.id) ?? null,
          })),
        };
      });

      api.get("/conversations/:id", async (request, reply) => {
        const { tenantId } = authOf(request);
        const { id } = request.params as { id: string };

        const rows = await db
          .select({
            id: conversations.id,
            owner: conversations.owner,
            status: conversations.status,
            lastMessageAt: conversations.lastMessageAt,
            createdAt: conversations.createdAt,
            contactName: contacts.name,
            phone: contacts.phone,
          })
          .from(conversations)
          .innerJoin(contacts, eq(conversations.contactId, contacts.id))
          .where(and(eq(conversations.id, id), eq(conversations.tenantId, tenantId)))
          .limit(1);

        const conversation = rows[0];
        if (!conversation) return notFound(reply);

        // Latest 200 messages, then chronological order for display. The
        // previous asc+limit returned the OLDEST 200, hiding recent messages in
        // long conversations.
        const recentThread = await db
          .select({
            id: messages.id,
            sender: messages.sender,
            direction: messages.direction,
            status: messages.status,
            body: messages.body,
            createdAt: messages.createdAt,
          })
          .from(messages)
          .where(eq(messages.conversationId, conversation.id))
          .orderBy(desc(messages.createdAt), desc(messages.id))
          .limit(200);
        const thread = recentThread.reverse();

        return {
          conversation: {
            id: conversation.id,
            owner: conversation.owner,
            status: conversation.status,
            lastMessageAt: conversation.lastMessageAt
              ? conversation.lastMessageAt.toISOString()
              : null,
            createdAt: conversation.createdAt.toISOString(),
            contactName: conversation.contactName,
            phone: conversation.phone,
          },
          messages: thread.map((row) => ({
            id: row.id,
            sender: row.sender,
            direction: row.direction,
            status: row.status,
            body: row.body,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      });

      api.post("/conversations/:id/takeover", async (request, reply) => {
        const auth = authOf(request);
        const { id } = request.params as { id: string };

        try {
          const result = await deps.handoffService.takeover(auth.tenantId, id, auth.userId);
          return { owner: result.owner };
        } catch (error) {
          if (error instanceof NotFoundError) return notFound(reply);
          if (error instanceof InvalidTransitionError) {
            return reply.code(409).send({ error: "invalid_transition", message: error.message });
          }
          throw error;
        }
      });

      api.post("/conversations/:id/release", async (request, reply) => {
        const auth = authOf(request);
        const { id } = request.params as { id: string };

        try {
          const result = await deps.handoffService.release(auth.tenantId, id, auth.userId);
          return { owner: result.owner };
        } catch (error) {
          if (error instanceof NotFoundError) return notFound(reply);
          if (error instanceof InvalidTransitionError) {
            return reply.code(409).send({ error: "invalid_transition", message: error.message });
          }
          throw error;
        }
      });

      api.post("/conversations/:id/messages", async (request, reply) => {
        const { tenantId } = authOf(request);
        const { id } = request.params as { id: string };
        const parsed = staffMessageSchema.safeParse(request.body ?? {});

        if (!parsed.success) {
          return reply.code(400).send({ error: "invalid_body", issues: parsed.error.issues });
        }

        try {
          const result = await sendStaffMessage(deps.pipeline, {
            tenantId,
            conversationId: id,
            text: parsed.data.text,
          });
          return { messageId: result.messageId };
        } catch (error) {
          if (error instanceof NotFoundError) return notFound(reply);
          if (error instanceof OutsideServiceWindowError) {
            return reply.code(409).send({
              error: "outside_service_window",
              message: SERVICE_WINDOW_MESSAGE.es,
              messageEn: SERVICE_WINDOW_MESSAGE.en,
              lastInboundAt: error.lastInboundAt.toISOString(),
            });
          }
          if (error instanceof ConflictError) {
            return reply.code(409).send({ error: "not_owned_by_person", message: error.message });
          }
          throw error;
        }
      });

      /* ------------------------------------------------------------- catalog */

      api.get("/catalog", async (request) => {
        const { tenantId } = authOf(request);
        const rows = await db
          .select()
          .from(catalogItems)
          .where(eq(catalogItems.tenantId, tenantId))
          .orderBy(asc(catalogItems.category), asc(catalogItems.name))
          .limit(500);
        return { items: rows.map(serializeCatalogItem) };
      });

      api.get("/catalog/:id", async (request, reply) => {
        const { tenantId } = authOf(request);
        const { id } = request.params as { id: string };
        if (!uuidPattern.test(id)) return notFound(reply);
        const rows = await db
          .select()
          .from(catalogItems)
          .where(and(eq(catalogItems.id, id), eq(catalogItems.tenantId, tenantId)))
          .limit(1);
        const row = rows[0];
        if (!row) return notFound(reply);
        return { item: serializeCatalogItem(row) };
      });

      api.post("/catalog", async (request, reply) => {
        const auth = authOf(request);
        const parsed = createCatalogItemSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply
            .code(422)
            .send({ error: "validation_failed", issues: parsed.error.issues });
        }
        const data = parsed.data;
        const now = new Date();
        const created = await db.transaction(async (tx) => {
          const [row] = await tx
            .insert(catalogItems)
            .values({
              tenantId: auth.tenantId,
              name: data.name,
              description: data.description ?? null,
              category: data.category,
              priceCents:
                data.price === undefined || data.price === null
                  ? null
                  : Math.round(data.price * 100),
              currency: data.currency ?? "MXN",
              available: data.available ?? true,
              servicePeriod: data.servicePeriod ?? null,
              dietaryTags: data.dietaryTags ?? [],
              allergens: data.allergens ?? [],
              allergensReviewed: data.allergensReviewed ?? false,
              seasonalUntil: data.seasonalUntil ?? null,
              createdAt: now,
              updatedAt: now,
            })
            .returning();
          if (!row) return null;
          await writeAudit(tx, {
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: "catalog.item_created",
            entityType: "catalog_item",
            entityId: row.id,
            details: { name: row.name, category: row.category },
          });
          return row;
        });
        if (!created) return reply.code(500).send({ error: "create_failed" });
        return reply.code(201).send({ item: serializeCatalogItem(created) });
      });

      api.post(
        "/catalog/import/preview",
        { bodyLimit: 512 * 1024 },
        async (request, reply) => {
          const auth = authOf(request);
          if (!checkCatalogImportRateLimit(reply, auth)) return reply;
          const parsed = catalogImportPreviewSchema.safeParse(request.body ?? {});
          if (!parsed.success) {
            return reply
              .code(422)
              .send({ error: "validation_failed", issues: parsed.error.issues });
          }
          const context = await loadCatalogImportContext(auth.tenantId);
          const result = analyzeCatalogCsv({
            csv: parsed.data.csv,
            existingItems: context.existingItems,
            defaultCurrency: context.defaultCurrency,
          });
          if (!result.ok) return catalogImportFailureReply(reply, result.failure);
          return {
            ok: result.analysis.ok,
            summary: result.analysis.summary,
            rows: result.analysis.rows,
            defaultCurrency: context.defaultCurrency,
          };
        },
      );

      api.post(
        "/catalog/import/commit",
        { bodyLimit: 512 * 1024 },
        async (request, reply) => {
          const auth = authOf(request);
          if (!checkCatalogImportRateLimit(reply, auth)) return reply;
          const parsed = catalogImportCommitSchema.safeParse(request.body ?? {});
          if (!parsed.success) {
            return reply
              .code(422)
              .send({ error: "validation_failed", issues: parsed.error.issues });
          }
          const policy = parsed.data.duplicatePolicy as CatalogCsvDuplicatePolicy;
          const csv = parsed.data.csv;
          const reviewedCurrency = parsed.data.defaultCurrency;
          try {
            const outcome = await db.transaction(async (tx) => {
              const tenantRows = await tx
                .select({ id: tenants.id })
                .from(tenants)
                .where(eq(tenants.id, auth.tenantId))
                .for("update")
                .limit(1);
              if (!tenantRows[0]) throw new NotFoundError("tenant not found");

              const existingItems = await tx
                .select({
                  id: catalogItems.id,
                  name: catalogItems.name,
                  category: catalogItems.category,
                })
                .from(catalogItems)
                .where(eq(catalogItems.tenantId, auth.tenantId));
              const configRows = await tx
                .select({
                  config: configVersions.config,
                  status: configVersions.status,
                  version: configVersions.version,
                })
                .from(configVersions)
                .where(eq(configVersions.tenantId, auth.tenantId))
                .orderBy(desc(configVersions.version))
                .limit(2);
              const chosen =
                configRows.find((row) => row.status === "draft") ??
                configRows.find((row) => row.status === "published");
              let defaultCurrency = "MXN";
              if (chosen) {
                const validated = validateDraftConfig(chosen.config);
                if (validated.ok) {
                  defaultCurrency = validated.config.business.currency ?? "MXN";
                }
              }
              if (reviewedCurrency !== defaultCurrency) {
                return { kind: "currency_mismatch" as const };
              }

              const result = analyzeCatalogCsv({
                csv,
                existingItems,
                defaultCurrency,
              });
              if (!result.ok) {
                return { kind: "failure" as const, failure: result.failure };
              }
              const analysis = result.analysis;
              if (analysis.summary.invalid > 0 || analysis.summary.valid === 0) {
                const issues = analysis.rows.flatMap((row) => row.issues);
                if (issues.length === 0) {
                  issues.push({
                    path: "rows",
                    message: "CSV must include at least one valid data row",
                  });
                }
                return {
                  kind: "invalid" as const,
                  issues,
                  summary: analysis.summary,
                  rows: analysis.rows,
                };
              }

              const operations = planCatalogCsvImport(analysis.rows, policy);
              const now = new Date();
              let created = 0;
              let updated = 0;
              let skipped = 0;
              const rowsOut: Array<typeof catalogItems.$inferSelect> = [];
              for (const operation of operations) {
                if (operation.kind === "skip") {
                  skipped += 1;
                  continue;
                }
                const values = catalogCsvDataToValues(operation.data);
                if (operation.kind === "create") {
                  const [row] = await tx
                    .insert(catalogItems)
                    .values({
                      ...values,
                      tenantId: auth.tenantId,
                      createdAt: now,
                      updatedAt: now,
                    })
                    .returning();
                  if (!row) throw new Error("catalog import insert failed");
                  created += 1;
                  rowsOut.push(row);
                  await writeAudit(tx, {
                    tenantId: auth.tenantId,
                    actorUserId: auth.userId,
                    action: "catalog.item_created",
                    entityType: "catalog_item",
                    entityId: row.id,
                    details: {
                      name: row.name,
                      category: row.category,
                      source: "csv_import",
                    },
                  });
                } else {
                  const [row] = await tx
                    .update(catalogItems)
                    .set({ ...values, updatedAt: now })
                    .where(
                      and(
                        eq(catalogItems.id, operation.itemId),
                        eq(catalogItems.tenantId, auth.tenantId),
                      ),
                    )
                    .returning();
                  if (!row) throw new NotFoundError("catalog item not found");
                  updated += 1;
                  rowsOut.push(row);
                  await writeAudit(tx, {
                    tenantId: auth.tenantId,
                    actorUserId: auth.userId,
                    action: "catalog.item_updated",
                    entityType: "catalog_item",
                    entityId: row.id,
                    details: {
                      fields: Object.keys(values),
                      source: "csv_import",
                    },
                  });
                }
              }
              await writeAudit(tx, {
                tenantId: auth.tenantId,
                actorUserId: auth.userId,
                action: "catalog.import_committed",
                entityType: "catalog_import",
                entityId: null,
                details: {
                  created,
                  updated,
                  skipped,
                  policy,
                },
              });
              return {
                kind: "ok" as const,
                summary: { created, updated, skipped },
                items: rowsOut.map(serializeCatalogItem),
              };
            });

            if (outcome.kind === "currency_mismatch") {
              return reply.code(409).send({
                error: "import_preview_stale",
                message: "catalog currency changed; preview again",
              });
            }
            if (outcome.kind === "failure") {
              return catalogImportFailureReply(reply, outcome.failure);
            }
            if (outcome.kind === "invalid") {
              return reply.code(422).send({
                error: "import_invalid",
                issues: outcome.issues,
                summary: outcome.summary,
                rows: outcome.rows,
              });
            }
            return {
              ok: true,
              summary: outcome.summary,
              items: outcome.items,
            };
          } catch (error) {
            if (error instanceof NotFoundError) return notFound(reply);
            throw error;
          }
        },
      );

      api.patch("/catalog/bulk-availability", async (request, reply) => {
        const auth = authOf(request);
        const parsed = catalogBulkAvailabilitySchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply
            .code(422)
            .send({ error: "validation_failed", issues: parsed.error.issues });
        }
        const { ids, available } = parsed.data;
        const now = new Date();
        try {
          const rows = await db.transaction(async (tx) => {
            const updated = await tx
              .update(catalogItems)
              .set({ available, updatedAt: now })
              .where(
                and(
                  eq(catalogItems.tenantId, auth.tenantId),
                  inArray(catalogItems.id, ids),
                ),
              )
              .returning();
            if (updated.length !== ids.length) {
              throw new NotFoundError("catalog item not found");
            }
            for (const row of updated) {
              await writeAudit(tx, {
                tenantId: auth.tenantId,
                actorUserId: auth.userId,
                action: "catalog.item_availability_updated",
                entityType: "catalog_item",
                entityId: row.id,
                details: { available, source: "bulk" },
              });
            }
            return updated;
          });
          return {
            ok: true,
            updatedIds: rows.map((row) => row.id),
            items: rows.map(serializeCatalogItem),
          };
        } catch (error) {
          if (error instanceof NotFoundError) return notFound(reply);
          throw error;
        }
      });

      api.patch("/catalog/:id", async (request, reply) => {
        const auth = authOf(request);
        const { id } = request.params as { id: string };
        if (!uuidPattern.test(id)) return notFound(reply);
        const parsed = patchCatalogItemSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply
            .code(422)
            .send({ error: "validation_failed", issues: parsed.error.issues });
        }
        const data = parsed.data;
        const update: Partial<typeof catalogItems.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (data.name !== undefined) update.name = data.name;
        if (data.description !== undefined) update.description = data.description ?? null;
        if (data.category !== undefined) update.category = data.category;
        if (data.price !== undefined) {
          update.priceCents =
            data.price === null ? null : Math.round(data.price * 100);
        }
        if (data.currency !== undefined) update.currency = data.currency;
        if (data.available !== undefined) update.available = data.available;
        if (data.servicePeriod !== undefined) {
          update.servicePeriod = data.servicePeriod ?? null;
        }
        if (data.dietaryTags !== undefined) update.dietaryTags = data.dietaryTags;
        if (data.allergens !== undefined) update.allergens = data.allergens;
        if (data.allergensReviewed !== undefined) {
          update.allergensReviewed = data.allergensReviewed;
        }
        if (data.seasonalUntil !== undefined) {
          update.seasonalUntil = data.seasonalUntil ?? null;
        }
        const updated = await db.transaction(async (tx) => {
          const [row] = await tx
            .update(catalogItems)
            .set(update)
            .where(and(eq(catalogItems.id, id), eq(catalogItems.tenantId, auth.tenantId)))
            .returning();
          if (!row) return null;
          await writeAudit(tx, {
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: "catalog.item_updated",
            entityType: "catalog_item",
            entityId: row.id,
            details: { fields: Object.keys(data) },
          });
          return row;
        });
        if (!updated) return notFound(reply);
        return { item: serializeCatalogItem(updated) };
      });

      api.delete("/catalog/:id", async (request, reply) => {
        const auth = authOf(request);
        const { id } = request.params as { id: string };
        if (!uuidPattern.test(id)) return notFound(reply);
        const deleted = await db.transaction(async (tx) => {
          const [row] = await tx
            .delete(catalogItems)
            .where(and(eq(catalogItems.id, id), eq(catalogItems.tenantId, auth.tenantId)))
            .returning({ id: catalogItems.id, name: catalogItems.name });
          if (!row) return null;
          await writeAudit(tx, {
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: "catalog.item_deleted",
            entityType: "catalog_item",
            entityId: row.id,
            details: { name: row.name },
          });
          return row;
        });
        if (!deleted) return notFound(reply);
        return { ok: true };
      });

      /* -------------------------------------------------------------- leads */

      api.get("/leads", async (request) => {
        const { tenantId } = authOf(request);
        const query = leadsQuerySchema.parse(request.query ?? {});

        const rows = await db
          .select({
            id: leads.id,
            status: leads.status,
            payload: leads.payload,
            reservation: leads.reservation,
            statusHistory: leads.statusHistory,
            createdAt: leads.createdAt,
            contactName: contacts.name,
            phone: contacts.phone,
          })
          .from(leads)
          .innerJoin(contacts, eq(leads.contactId, contacts.id))
          .where(
            and(
              eq(leads.tenantId, tenantId),
              query.status ? eq(leads.status, query.status) : undefined,
            ),
          )
          .orderBy(desc(leads.createdAt))
          .limit(200);

        return { leads: rows.map(serializeLead) };
      });

      api.patch("/leads/:id", async (request, reply) => {
        const auth = authOf(request);
        const { tenantId } = auth;
        const { id } = request.params as { id: string };
        const parsed = leadStatusSchema.safeParse(request.body ?? {});

        if (!parsed.success) {
          return reply.code(400).send({ error: "invalid_body", issues: parsed.error.issues });
        }
        if (!uuidPattern.test(id)) return notFound(reply);
        const action = parsed.data.action;
        const nextStatus =
          action === "confirm"
            ? "converted"
            : action === "decline"
              ? "lost"
              : action === "propose_time"
                ? "contacted"
                : parsed.data.status;
        if (!nextStatus) {
          return reply.code(400).send({ error: "invalid_body", issues: [{ path: "status", message: "required" }] });
        }

        const existingRows = await db
          .select({
            id: leads.id,
            payload: leads.payload,
            reservation: leads.reservation,
            statusHistory: leads.statusHistory,
          })
          .from(leads)
          .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)))
          .limit(1);
        const existing = existingRows[0];
        if (!existing) return notFound(reply);

        const now = new Date();
        const nextReservation = { ...existing.reservation };
        if (action === "propose_time" && parsed.data.proposedTime) {
          nextReservation.proposedTime = parsed.data.proposedTime;
        }
        const history = Array.isArray(existing.statusHistory) ? existing.statusHistory : [];
        const nextHistory = [
          ...history,
          {
            status: nextStatus,
            action: action ?? "status",
            at: now.toISOString(),
            by: auth.userId,
            ...(parsed.data.proposedTime ? { proposedTime: parsed.data.proposedTime } : {}),
          },
        ];

        await db.transaction(async (tx) => {
          await tx
            .update(leads)
            .set({
              status: nextStatus,
              reservation: nextReservation,
              statusHistory: nextHistory,
              updatedAt: now,
            })
            .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)));
          await writeAudit(tx, {
            tenantId,
            actorUserId: auth.userId,
            action: action ? `lead.${action}` : "lead.status_changed",
            entityType: "lead",
            entityId: id,
            details: {
              status: nextStatus,
              ...(action ? { action } : {}),
              ...(parsed.data.proposedTime ? { proposedTime: parsed.data.proposedTime } : {}),
            },
          });
        });
        return { ok: true, status: nextStatus, statusHistory: nextHistory };
      });

      /* ---------------------------------------------------------- knowledge */

      api.get("/knowledge", async (request) => {
        const { tenantId } = authOf(request);
        const query = knowledgeQuerySchema.parse(request.query ?? {});
        const status = query.status ?? "active";

        const rows = await db
          .select()
          .from(knowledgeItems)
          .where(
            and(
              eq(knowledgeItems.tenantId, tenantId),
              query.locale ? eq(knowledgeItems.locale, query.locale) : undefined,
              status === "active"
                ? ne(knowledgeItems.status, "archived")
                : eq(knowledgeItems.status, status),
            ),
          )
          .orderBy(asc(knowledgeItems.category), asc(knowledgeItems.question))
          .limit(500);

        return { items: rows.map(serializeKnowledgeItem) };
      });

      api.get("/knowledge/:id", async (request, reply) => {
        const { tenantId } = authOf(request);
        const { id } = request.params as { id: string };
        if (!uuidPattern.test(id)) return notFound(reply);

        const rows = await db
          .select()
          .from(knowledgeItems)
          .where(and(eq(knowledgeItems.id, id), eq(knowledgeItems.tenantId, tenantId)))
          .limit(1);
        const row = rows[0];
        if (!row) return notFound(reply);
        return { item: serializeKnowledgeItem(row) };
      });

      api.post("/knowledge", async (request, reply) => {
        const auth = authOf(request);
        const parsed = createKnowledgeSchema.safeParse(request.body ?? {});

        if (!parsed.success) {
          return reply.code(422).send({ error: "validation_failed", issues: parsed.error.issues });
        }

        if (parsed.data.pairId) {
          const pairRows = await db
            .select({ id: knowledgeItems.id, locale: knowledgeItems.locale })
            .from(knowledgeItems)
            .where(
              and(
                eq(knowledgeItems.tenantId, auth.tenantId),
                eq(knowledgeItems.pairId, parsed.data.pairId),
              ),
            )
            .limit(20);
          if (pairRows.length === 0) {
            return reply.code(422).send({
              error: "validation_failed",
              issues: [{ path: "pairId", message: "unknown pair" }],
            });
          }
          if (pairRows.some((row) => row.locale === parsed.data.locale)) {
            return reply.code(409).send({
              error: "conflict",
              message: "locale already exists in pair",
            });
          }
        }

        let id: string;
        let pairId: string;
        try {
          const result = await db.transaction(async (tx) => {
            const newId = randomUUID();
            const nextPairId = parsed.data.pairId ?? newId;
            const inserted = await tx
              .insert(knowledgeItems)
              .values({
                id: newId,
                pairId: nextPairId,
                tenantId: auth.tenantId,
                locale: parsed.data.locale,
                category: parsed.data.category,
                question: parsed.data.question,
                answer: parsed.data.answer,
                status: parsed.data.status ?? "published",
              })
              .returning({ id: knowledgeItems.id, pairId: knowledgeItems.pairId });

            const insertedId = inserted[0]?.id;
            if (!insertedId) throw new Error("knowledge insert failed");

            const auditEntry: AuditEntry = {
              tenantId: auth.tenantId,
              actorUserId: auth.userId,
              action: "knowledge.created",
              entityType: "knowledge_item",
              entityId: insertedId,
              details: { locale: parsed.data.locale, category: parsed.data.category },
            };
            const auditAttempt = await writeAuditInSavepoint(tx, auditEntry);
            if (!auditAttempt.ok) {
              throw new AuditWriteError(
                makeAuditFailureRecord({
                  tenantId: auth.tenantId,
                  actorUserId: auth.userId,
                  action: auditEntry.action,
                  entityType: auditEntry.entityType,
                  entityId: insertedId,
                  entry: auditEntry,
                  attempt: auditAttempt,
                  requestId: request.id,
                }),
              );
            }

            return { id: insertedId, pairId: nextPairId };
          });
          id = result.id;
          pairId = result.pairId;
        } catch (error) {
          if (error instanceof AuditWriteError) logAuditFailure(deps.logger, error.failure);
          throw error;
        }

        return reply.code(201).send({ id, pairId });
      });

      api.patch("/knowledge/:id", async (request, reply) => {
        const auth = authOf(request);
        const { id } = request.params as { id: string };
        const parsed = patchKnowledgeSchema.safeParse(request.body ?? {});

        if (!parsed.success) {
          return reply.code(422).send({ error: "validation_failed", issues: parsed.error.issues });
        }

        const { expectedUpdatedAt, ...data } = parsed.data;

        const patch: Partial<typeof knowledgeItems.$inferInsert> = {};
        if (data.locale !== undefined) patch.locale = data.locale;
        if (data.category !== undefined) patch.category = data.category;
        if (data.question !== undefined) patch.question = data.question;
        if (data.answer !== undefined) patch.answer = data.answer;
        if (data.status !== undefined) patch.status = data.status;

        const expectedDate = expectedUpdatedAt ? new Date(expectedUpdatedAt) : null;
        const now = new Date();

        type PatchResult =
          | { kind: "not_found" }
          | { kind: "validation_failed"; issue: { path: string; message: string } }
          | { kind: "conflict"; message: string }
          | {
              kind: "ok";
              auditFailure?: AuditFailureRecord;
              fallbackEventResult?: AuditFailureEventResult;
            };

        let result: PatchResult;
        try {
          result = await db.transaction(async (tx): Promise<PatchResult> => {
            const existingRows = await tx
              .select({
                id: knowledgeItems.id,
                status: knowledgeItems.status,
                updatedAt: knowledgeItems.updatedAt,
              })
              .from(knowledgeItems)
              .where(and(eq(knowledgeItems.id, id), eq(knowledgeItems.tenantId, auth.tenantId)))
              .limit(1)
              .for("update");
            const existing = existingRows[0];
            if (!existing) return { kind: "not_found" };

            if (data.status === "published") {
              if (existing.status === "archived") {
                return {
                  kind: "conflict",
                  message: "only draft knowledge items can be published",
                };
              }
              if (existing.status === "draft" && !expectedDate) {
                return {
                  kind: "validation_failed",
                  issue: {
                    path: "expectedUpdatedAt",
                    message: "required when publishing a draft",
                  },
                };
              }
            }

            // A supplied revision is always enforced so older editors cannot
            // overwrite content that changed (including after another operator
            // published the row). Omitting it preserves legacy content-only
            // writes unless the request is a draft -> published transition.
            if (expectedDate && existing.updatedAt.getTime() !== expectedDate.getTime()) {
              return {
                kind: "conflict",
                message: "knowledge item changed; reload and review again",
              };
            }

            const updated = await tx
              .update(knowledgeItems)
              .set({ ...patch, updatedAt: now })
              .where(and(eq(knowledgeItems.id, id), eq(knowledgeItems.tenantId, auth.tenantId)))
              .returning({ id: knowledgeItems.id });

            if (updated.length === 0) return { kind: "not_found" };

            const auditEntry: AuditEntry = {
              tenantId: auth.tenantId,
              actorUserId: auth.userId,
              action: "knowledge.updated",
              entityType: "knowledge_item",
              entityId: id,
              details: { fields: Object.keys(patch) },
            };
            const containment = isContainmentKnowledgeChange(existing.status, patch);
            const auditAttempt = await writeAuditInSavepoint(tx, auditEntry);
            if (auditAttempt.ok) return { kind: "ok" };

            const failure = makeAuditFailureRecord({
              tenantId: auth.tenantId,
              actorUserId: auth.userId,
              action: auditEntry.action,
              entityType: auditEntry.entityType,
              entityId: id,
              entry: auditEntry,
              attempt: auditAttempt,
              requestId: request.id,
            });
            if (!containment) throw new AuditWriteError(failure);

            const fallbackEventResult = await recordAuditFailureEventInSavepoint(tx, failure);
            return { kind: "ok", auditFailure: failure, fallbackEventResult };
          });
        } catch (error) {
          if (error instanceof AuditWriteError) logAuditFailure(deps.logger, error.failure);
          throw error;
        }

        if (result.kind === "not_found") return notFound(reply);
        if (result.kind === "validation_failed") {
          return reply.code(422).send({
            error: "validation_failed",
            issues: [result.issue],
          });
        }
        if (result.kind === "conflict") {
          return reply.code(409).send({ error: "conflict", message: result.message });
        }
        if (result.auditFailure) {
          logAuditFailure(deps.logger, result.auditFailure, {
            eventRecorded: result.fallbackEventResult?.ok ?? false,
            eventInserted: result.fallbackEventResult?.inserted ?? false,
            ...(result.fallbackEventResult?.errorName
              ? { fallbackErrorName: result.fallbackEventResult.errorName }
              : {}),
            ...(result.fallbackEventResult?.errorCode
              ? { fallbackErrorCode: result.fallbackEventResult.errorCode }
              : {}),
          });
        }
        return { ok: true, updatedAt: now.toISOString() };
      });

      api.get("/knowledge-gaps", async (request, reply) => {
        const { tenantId } = authOf(request);
        const parsed = knowledgeGapsQuerySchema.safeParse(request.query ?? {});
        if (!parsed.success) {
          return reply.code(422).send({ error: "validation_failed", issues: parsed.error.issues });
        }

        const rows = await db.execute(sql`
          with gap_events as (
            select payload->>'normalizedQuestion' as normalized_question,
                   payload->>'question' as question,
                   payload->>'locale' as locale,
                   occurred_at,
                   encode(sha256(
                     convert_to(coalesce(payload->>'normalizedQuestion', ''), 'UTF8')
                     || decode('00', 'hex')
                     || convert_to(coalesce(payload->>'locale', ''), 'UTF8')
                   ), 'hex') as gap_key
            from events
            where tenant_id = ${tenantId}
              and type = 'knowledge.gap'
              and occurred_at >= now() - make_interval(days => ${parsed.data.days}::int)
          ),
          grouped as (
            select normalized_question,
                   locale,
                   gap_key,
                   (array_agg(question order by occurred_at desc))[1] as sample_question,
                   count(*)::int as count,
                   max(occurred_at) as last_seen
            from gap_events
            group by normalized_question, locale, gap_key
          )
          select g.normalized_question,
                 g.sample_question,
                 g.locale,
                 g.count,
                 g.last_seen
          from grouped g
          left join knowledge_gap_dispositions d
            on d.tenant_id = ${tenantId}
           and d.gap_key = g.gap_key
          where d.id is null
             or g.last_seen > d.resolved_at
          order by g.count desc, g.last_seen desc
          limit 100
        `);
        const resultRows = rows as unknown as Array<Record<string, unknown>>;

        return {
          gaps: resultRows.map((row) => ({
            normalizedQuestion:
              typeof row.normalized_question === "string" ? row.normalized_question : null,
            sampleQuestion: typeof row.sample_question === "string" ? row.sample_question : null,
            locale: typeof row.locale === "string" ? row.locale : null,
            count: Number(row.count ?? 0),
            lastSeen:
              row.last_seen instanceof Date
                ? row.last_seen.toISOString()
                : typeof row.last_seen === "string"
                  ? new Date(row.last_seen).toISOString()
                  : null,
          })),
        };
      });

      api.patch("/knowledge-gaps/disposition", async (request, reply) => {
        const auth = authOf(request);
        const parsed = knowledgeGapDispositionSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply
            .code(422)
            .send({ error: "validation_failed", issues: parsed.error.issues });
        }

        const normalizedQuestion = normalizeKnowledgeGapQuestion(
          parsed.data.normalizedQuestion,
        );
        if (!normalizedQuestion) {
          return reply.code(422).send({
            error: "validation_failed",
            issues: [{ path: "normalizedQuestion", message: "Required" }],
          });
        }

        const { disposition, locale, knowledgeItemId } = parsed.data;
        let linkedItemId: string | null = null;

        if (disposition === "linked") {
          if (!knowledgeItemId) {
            return reply.code(422).send({
              error: "validation_failed",
              issues: [{ path: "knowledgeItemId", message: "Required when linking" }],
            });
          }
          const itemRows = await db
            .select({
              id: knowledgeItems.id,
              status: knowledgeItems.status,
              locale: knowledgeItems.locale,
            })
            .from(knowledgeItems)
            .where(
              and(
                eq(knowledgeItems.id, knowledgeItemId),
                eq(knowledgeItems.tenantId, auth.tenantId),
              ),
            )
            .limit(1);
          const item = itemRows[0];
          if (!item) return notFound(reply);
          if (item.status !== "published") {
            return reply.code(422).send({
              error: "validation_failed",
              issues: [{ path: "knowledgeItemId", message: "Must be published" }],
            });
          }
          if (locale !== null && item.locale !== locale) {
            return reply.code(422).send({
              error: "validation_failed",
              issues: [{ path: "knowledgeItemId", message: "Locale mismatch" }],
            });
          }
          linkedItemId = item.id;
        } else if (knowledgeItemId !== undefined) {
          return reply.code(422).send({
            error: "validation_failed",
            issues: [{ path: "knowledgeItemId", message: "Not allowed for this disposition" }],
          });
        }

        const gapKey = knowledgeGapKey(normalizedQuestion, locale);
        const now = new Date();
        await db.transaction(async (tx) => {
          await tx
            .insert(knowledgeGapDispositions)
            .values({
              tenantId: auth.tenantId,
              gapKey,
              locale,
              status: disposition,
              knowledgeItemId: linkedItemId,
              resolvedBy: auth.userId,
              resolvedAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [knowledgeGapDispositions.tenantId, knowledgeGapDispositions.gapKey],
              set: {
                locale,
                status: disposition,
                knowledgeItemId: linkedItemId,
                resolvedBy: auth.userId,
                resolvedAt: now,
                updatedAt: now,
              },
              setWhere: sql`excluded.resolved_at >= ${knowledgeGapDispositions.resolvedAt}`,
            });
          await writeAudit(tx, {
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: `knowledge_gap.${disposition}`,
            entityType: "knowledge_gap",
            entityId: gapKey,
            details: {
              disposition,
              locale,
              ...(linkedItemId ? { knowledgeItemId: linkedItemId } : {}),
            },
          });
        });

        return {
          ok: true,
          disposition,
          ...(linkedItemId ? { linkedKnowledgeItemId: linkedItemId } : {}),
        };
      });

      api.delete("/knowledge/:id", async (request, reply) => {
        const auth = authOf(request);
        const { id } = request.params as { id: string };

        type ArchiveResult = {
          archivedId: string | null;
          auditFailure?: AuditFailureRecord;
          fallbackEventResult?: AuditFailureEventResult;
        };

        const result = await db.transaction(async (tx): Promise<ArchiveResult> => {
          const updated = await tx
            .update(knowledgeItems)
            .set({ status: "archived", updatedAt: new Date() })
            .where(and(eq(knowledgeItems.id, id), eq(knowledgeItems.tenantId, auth.tenantId)))
            .returning({ id: knowledgeItems.id });

          if (updated.length === 0) return { archivedId: null };

          const auditEntry: AuditEntry = {
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: "knowledge.archived",
            entityType: "knowledge_item",
            entityId: id,
          };
          const auditAttempt = await writeAuditInSavepoint(tx, auditEntry);
          if (auditAttempt.ok) return { archivedId: updated[0]?.id ?? null };

          const failure = makeAuditFailureRecord({
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: auditEntry.action,
            entityType: auditEntry.entityType,
            entityId: id,
            entry: auditEntry,
            attempt: auditAttempt,
            requestId: request.id,
          });
          const fallbackEventResult = await recordAuditFailureEventInSavepoint(tx, failure);
          return {
            archivedId: updated[0]?.id ?? null,
            auditFailure: failure,
            fallbackEventResult,
          };
        });

        if (!result.archivedId) return notFound(reply);
        if (result.auditFailure) {
          logAuditFailure(deps.logger, result.auditFailure, {
            eventRecorded: result.fallbackEventResult?.ok ?? false,
            eventInserted: result.fallbackEventResult?.inserted ?? false,
            ...(result.fallbackEventResult?.errorName
              ? { fallbackErrorName: result.fallbackEventResult.errorName }
              : {}),
            ...(result.fallbackEventResult?.errorCode
              ? { fallbackErrorCode: result.fallbackEventResult.errorCode }
              : {}),
          });
        }

        return { ok: true, status: "archived" };
      });

      /* ------------------------------------------------------------ settings */

      api.get("/settings", async (request) => {
        const { tenantId } = authOf(request);

        const publishedRows = await db
          .select({ config: configVersions.config, version: configVersions.version })
          .from(configVersions)
          .where(and(eq(configVersions.tenantId, tenantId), eq(configVersions.status, "published")))
          .orderBy(desc(configVersions.version))
          .limit(1);

        const draftRows = await db
          .select({ config: configVersions.config, version: configVersions.version })
          .from(configVersions)
          .where(and(eq(configVersions.tenantId, tenantId), eq(configVersions.status, "draft")))
          .orderBy(desc(configVersions.version))
          .limit(1);

        return {
          published: publishedRows[0]?.config ?? null,
          publishedVersion: publishedRows[0]?.version ?? null,
          draft: draftRows[0]?.config ?? null,
          draftVersion: draftRows[0]?.version ?? null,
        };
      });

      api.put("/settings/draft", async (request, reply) => {
        const auth = authOf(request);
        const parsed = draftSchema.safeParse(request.body ?? {});

        if (!parsed.success) {
          return reply.code(400).send({ error: "invalid_body" });
        }

        const validated = validateDraftConfig(parsed.data.config);
        if (!validated.ok) {
          return reply.code(422).send({ error: "validation_failed", issues: validated.issues });
        }

        const existing = await db
          .select({ id: configVersions.id, version: configVersions.version })
          .from(configVersions)
          .where(and(eq(configVersions.tenantId, auth.tenantId), eq(configVersions.status, "draft")))
          .orderBy(desc(configVersions.version))
          .limit(1);

        const now = new Date();
        const draftRow = existing[0];

        if (draftRow) {
          await db
            .update(configVersions)
            .set({ config: validated.config, updatedAt: now })
            .where(eq(configVersions.id, draftRow.id));
          return { ok: true, version: draftRow.version };
        }

        const latest = await db
          .select({ version: configVersions.version })
          .from(configVersions)
          .where(eq(configVersions.tenantId, auth.tenantId))
          .orderBy(desc(configVersions.version))
          .limit(1);

        const version = (latest[0]?.version ?? 0) + 1;
        await db.insert(configVersions).values({
          tenantId: auth.tenantId,
          version,
          status: "draft",
          config: validated.config,
        });

        return { ok: true, version };
      });

      api.post("/settings/publish", async (request, reply) => {
        const auth = authOf(request);
        const parsed = draftSchema.safeParse(request.body ?? {});

        if (!parsed.success) {
          return reply.code(400).send({ error: "invalid_body" });
        }

        const validated = validatePublishConfig(parsed.data.config);
        if (!validated.ok) {
          return reply.code(422).send({ error: "validation_failed", issues: validated.issues });
        }

        const version = await db.transaction(async (tx) => {
          // C4: serialise publishes per tenant. Without this row lock two
          // concurrent publishes race the partial unique index and the loser
          // fails with a 500 instead of losing cleanly (last write wins).
          const tenantRow = await tx
            .select({ id: tenants.id })
            .from(tenants)
            .where(eq(tenants.id, auth.tenantId))
            .for("update")
            .limit(1);
          if (!tenantRow[0]) throw new NotFoundError("tenant not found");

          const latest = await tx
            .select({ version: configVersions.version })
            .from(configVersions)
            .where(eq(configVersions.tenantId, auth.tenantId))
            .orderBy(desc(configVersions.version))
            .limit(1);

          const nextVersion = (latest[0]?.version ?? 0) + 1;

          // Replace every previous row: the partial unique index guarantees
          // that only one published version can exist per tenant (T-11).
          await tx.delete(configVersions).where(eq(configVersions.tenantId, auth.tenantId));

          await tx.insert(configVersions).values({
            tenantId: auth.tenantId,
            version: nextVersion,
            status: "published",
            config: validated.config,
            publishedAt: new Date(),
          });

          await writeAudit(tx, {
            tenantId: auth.tenantId,
            actorUserId: auth.userId,
            action: "settings.published",
            entityType: "config_version",
            entityId: `${auth.tenantId}:${nextVersion}`,
            details: { version: nextVersion },
          });

          return nextVersion;
        });

        // §3.4: same-process invalidation so the next pipeline run sees it.
        deps.configService.invalidate(auth.tenantId);

        return { ok: true, version };
      });
    },
    { prefix: "/api" },
  );
}
