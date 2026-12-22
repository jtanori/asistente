import type { SupportedLocale } from "@ab/core";

export interface KnowledgeEntry {
  id: string;
  question: string;
  answer: string;
  locale?: SupportedLocale;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ReplyModelOutput {
  reply: string;
  grounded: boolean;
  escalate: boolean;
  escalationReason: string | null;
  usedKnowledgeIds: string[];
}

export type ReplyResult = ReplyModelOutput;

export const NO_KNOWLEDGE_MARKER = "(no approved information available)";

/** Renders approved knowledge as [id] Q/A pairs the model must cite. */
export function buildKnowledgeBlock(knowledge: KnowledgeEntry[]): string {
  if (knowledge.length === 0) return NO_KNOWLEDGE_MARKER;
  return knowledge
    .map((item) => `[${item.id}] Q: ${item.question}\nA: ${item.answer}`)
    .join("\n\n");
}

/**
 * Code-level safety net around the model's own claims:
 *  - usedKnowledgeIds only keeps ids that exist in the provided knowledge
 *  - a grounded claim that cites nothing valid while knowledge exists is ungrounded
 *  - anything ungrounded must escalate to a human
 */
export function applyKnowledgeSafety(input: {
  knowledge: KnowledgeEntry[];
  model: ReplyModelOutput;
  allowUncited?: boolean;
}): ReplyResult {
  const validIds = new Set(input.knowledge.map((item) => item.id));
  const usedKnowledgeIds = input.model.usedKnowledgeIds.filter((id) => validIds.has(id));
  const citedNothing = input.model.usedKnowledgeIds.length === 0;

  let grounded = input.model.grounded;
  if (
    grounded &&
    usedKnowledgeIds.length === 0 &&
    !(input.allowUncited === true && citedNothing) &&
    (input.knowledge.length > 0 || !citedNothing)
  ) {
    grounded = false;
  }

  const escalate = grounded ? input.model.escalate : true;
  const escalationReason = grounded
    ? input.model.escalationReason
    : (input.model.escalationReason ?? "knowledge_gap");

  return {
    reply: input.model.reply,
    grounded,
    escalate,
    escalationReason,
    usedKnowledgeIds,
  };
}
