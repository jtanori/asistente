import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { knowledge } from "@/db/schema";

const ENGLISH_MARKERS = new Set([
  "the",
  "is",
  "are",
  "do",
  "does",
  "can",
  "you",
  "your",
  "we",
  "for",
  "and",
  "how",
  "much",
  "what",
  "when",
  "where",
  "have",
  "there",
  "included",
  "cost",
  "night",
  "available",
  "availability",
  "thanks",
  "hello",
  "please",
  "airport",
  "transfer",
]);

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(normalize(value).split(" ").filter((word) => word.length > 1));
}

function looksEnglish(value: string): boolean {
  const words = normalize(value).split(" ").filter(Boolean);
  if (words.length === 0) return false;
  let hits = 0;
  for (const word of words) if (ENGLISH_MARKERS.has(word)) hits += 1;
  return hits >= 2;
}

type KnowledgeItem = {
  id: string;
  category: string;
  language: string;
  question: string;
  answer: string;
};

/**
 * Devuelve la respuesta de la base de preguntas frecuentes que más se
 * acerca al mensaje del cliente, o null cuando no hay coincidencia suficiente.
 */
export async function findAutomaticReply(
  tenantId: string,
  message: string,
): Promise<KnowledgeItem | null> {
  const items = (await db
    .select({
      id: knowledge.id,
      category: knowledge.category,
      language: knowledge.language,
      question: knowledge.question,
      answer: knowledge.answer,
    })
    .from(knowledge)
    .where(and(eq(knowledge.tenantId, tenantId), eq(knowledge.archived, false)))) as KnowledgeItem[];

  if (items.length === 0) return null;

  const queryTokens = tokens(message);
  if (queryTokens.size === 0) return null;

  const preferred = looksEnglish(message) ? "en" : "es";
  let best: { item: KnowledgeItem; score: number } | null = null;

  for (const item of items) {
    const questionTokens = tokens(item.question);
    if (questionTokens.size === 0) continue;
    let overlap = 0;
    for (const token of queryTokens) if (questionTokens.has(token)) overlap += 1;
    if (overlap === 0) continue;
    const score = overlap / Math.max(queryTokens.size, questionTokens.size);
    const languageBonus = item.language === preferred ? 0.06 : 0;
    const total = score + languageBonus;
    if (!best || total > best.score) best = { item, score: total };
  }

  if (!best || best.score < 0.34) return null;
  return best.item;
}
