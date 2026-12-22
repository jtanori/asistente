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

export const NO_KNOWLEDGE_MARKER = "(no approved information available)";

/** Renders approved knowledge as [id] (locale) Q/A pairs the model must cite. */
export function buildKnowledgeBlock(knowledge: KnowledgeEntry[]): string {
  if (knowledge.length === 0) return NO_KNOWLEDGE_MARKER;
  return knowledge
    .map(
      (item) =>
        `[${item.id}] (${item.locale ?? "??"}) Q: ${item.question}\nA: ${item.answer}`,
    )
    .join("\n\n");
}
