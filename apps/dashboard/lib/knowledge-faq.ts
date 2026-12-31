import type { KnowledgeItem } from "@/lib/types";
import type { KnowledgeDraft } from "@/lib/knowledge-draft";

export function normalizeKnowledgeQuestion(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findDuplicateKnowledgeItems(
  items: readonly KnowledgeItem[],
  query: { question: string; locale: string; excludeId?: string | null },
): KnowledgeItem[] {
  const target = normalizeKnowledgeQuestion(query.question);
  if (!target) return [];
  return items.filter(
    (item) =>
      item.status !== "archived" &&
      item.locale === query.locale &&
      item.id !== query.excludeId &&
      normalizeKnowledgeQuestion(item.question) === target,
  );
}

export function knowledgeIssueFieldId(path: string): string | null {
  switch (path) {
    case "category":
      return "categoria";
    case "locale":
      return "idioma";
    case "question":
      return "pregunta";
    case "answer":
      return "respuesta";
    default:
      return null;
  }
}

export function knowledgeFormSnapshotKey(form: KnowledgeDraft): string {
  return JSON.stringify([
    form.id,
    form.category,
    form.locale,
    form.question,
    form.answer,
    form.updatedAt,
  ]);
}
