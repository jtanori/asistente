import { and, eq, inArray } from "drizzle-orm";
import { InvalidTransitionError, transition } from "@ab/core";
import type { ConversationOwner } from "@ab/core";
import { conversations, handoffs } from "@ab/database";
import type { Db } from "@ab/database";
import { writeAudit } from "../audit.ts";
import { NotFoundError } from "../errors.ts";
import type { Logger } from "../logger.ts";
import type { Notifier } from "./notifier.ts";

export interface RequestHandoffOptions {
  reason?: string | undefined;
  customerName?: string | undefined;
  language?: string | undefined;
}

export interface HandoffResult {
  changed: boolean;
  owner: ConversationOwner;
}

/**
 * Every transition runs in a transaction with SELECT … FOR UPDATE on the
 * conversation row, and goes through @ab/core's transition().
 */
export class HandoffService {
  private readonly db: Db;
  private readonly notifier: Notifier;
  private readonly logger: Logger;

  constructor(db: Db, notifier: Notifier, logger: Logger) {
    this.db = db;
    this.notifier = notifier;
    this.logger = logger;
  }

  /** Pipeline path: never throws on an illegal transition, reports changed:false. */
  async request(
    tenantId: string,
    conversationId: string,
    options: RequestHandoffOptions = {},
  ): Promise<HandoffResult> {
    const result = await this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.id, conversationId),
            eq(conversations.tenantId, tenantId),
          ),
        )
        .for("update");

      const conversation = rows[0];
      if (!conversation) throw new NotFoundError("conversation not found");

      let next: ConversationOwner;
      try {
        next = transition(conversation.owner, "request_handoff");
      } catch (error) {
        if (!(error instanceof InvalidTransitionError)) throw error;
        return { changed: false as const, owner: conversation.owner };
      }

      const now = new Date();
      await tx
        .update(conversations)
        .set({ owner: next, updatedAt: now })
        .where(eq(conversations.id, conversation.id));

      await tx.insert(handoffs).values({
        tenantId,
        conversationId: conversation.id,
        status: "requested",
        reason: options.reason ?? null,
      });

      await writeAudit(tx, {
        tenantId,
        action: "handoff.requested",
        entityType: "conversation",
        entityId: conversation.id,
        details: { reason: options.reason ?? null, from: conversation.owner, to: next },
      });

      return { changed: true as const, owner: next };
    });

    if (result.changed) {
      await this.notifier.notify(tenantId, "handoff.requested", conversationId, {
        customerName: options.customerName ?? null,
        language: options.language ?? null,
        reason: options.reason ?? null,
      });
    } else {
      this.logger.info({ conversationId, owner: result.owner }, "handoff already active");
    }

    return result;
  }

  /** Staff takes the conversation: acknowledge open handoffs and assign them. */
  async takeover(
    tenantId: string,
    conversationId: string,
    actorUserId: string,
  ): Promise<{ owner: ConversationOwner }> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.id, conversationId),
            eq(conversations.tenantId, tenantId),
          ),
        )
        .for("update");

      const conversation = rows[0];
      if (!conversation) throw new NotFoundError("conversation not found");

      const next = transition(conversation.owner, "acknowledge");
      const now = new Date();

      await tx
        .update(conversations)
        .set({ owner: next, updatedAt: now })
        .where(eq(conversations.id, conversation.id));

      await tx
        .update(handoffs)
        .set({
          status: "acknowledged",
          acknowledgedAt: now,
          assignedTo: actorUserId,
          updatedAt: now,
        })
        .where(
          and(
            eq(handoffs.tenantId, tenantId),
            eq(handoffs.conversationId, conversation.id),
            eq(handoffs.status, "requested"),
          ),
        );

      await writeAudit(tx, {
        tenantId,
        actorUserId,
        action: "conversation.takeover",
        entityType: "conversation",
        entityId: conversation.id,
        details: { from: conversation.owner, to: next },
      });

      this.logger.info({ conversationId, owner: next }, "conversation taken over");
      return { owner: next };
    });
  }

  /** Staff hands the conversation back to the assistant. */
  async release(
    tenantId: string,
    conversationId: string,
    actorUserId: string,
  ): Promise<{ owner: ConversationOwner }> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.id, conversationId),
            eq(conversations.tenantId, tenantId),
          ),
        )
        .for("update");

      const conversation = rows[0];
      if (!conversation) throw new NotFoundError("conversation not found");

      const next = transition(conversation.owner, "release");
      const now = new Date();

      await tx
        .update(conversations)
        .set({ owner: next, updatedAt: now })
        .where(eq(conversations.id, conversation.id));

      await tx
        .update(handoffs)
        .set({ status: "released", updatedAt: now })
        .where(
          and(
            eq(handoffs.tenantId, tenantId),
            eq(handoffs.conversationId, conversation.id),
            inArray(handoffs.status, ["requested", "acknowledged"]),
          ),
        );

      await writeAudit(tx, {
        tenantId,
        actorUserId,
        action: "conversation.release",
        entityType: "conversation",
        entityId: conversation.id,
        details: { from: conversation.owner, to: next },
      });

      this.logger.info({ conversationId, owner: next }, "conversation released");
      return { owner: next };
    });
  }
}
