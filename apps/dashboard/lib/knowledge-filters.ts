import type { KnowledgeItem } from "./types";

export type KnowledgeStatusFilter = "active" | "published" | "draft" | "archived";
export type KnowledgeLocaleFilter = "all" | "es" | "en";

export interface KnowledgeFilterOptions {
  statusFilter: KnowledgeStatusFilter;
  localeFilter: KnowledgeLocaleFilter;
  categoryFilter: string;
  query: string;
}

export function normalizeKnowledgeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();
}

export function filterKnowledgeItems(
  items: KnowledgeItem[],
  options: KnowledgeFilterOptions,
): KnowledgeItem[] {
  const query = normalizeKnowledgeSearch(options.query);
  return items.filter((item) => {
    if (options.statusFilter === "published" && item.status !== "published") {
      return false;
    }
    if (options.statusFilter === "draft" && item.status !== "draft") return false;
    if (options.statusFilter === "archived" && item.status !== "archived") {
      return false;
    }
    if (options.statusFilter === "active" && item.status === "archived") {
      return false;
    }
    if (options.localeFilter !== "all" && item.locale !== options.localeFilter) {
      return false;
    }
    if (options.categoryFilter !== "all" && item.category !== options.categoryFilter) {
      return false;
    }
    if (!query) return true;
    return [item.category, item.question, item.answer].some((value) =>
      normalizeKnowledgeSearch(value).includes(query),
    );
  });
}
