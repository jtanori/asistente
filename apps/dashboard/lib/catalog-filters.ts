import type { CatalogItem } from "@/lib/types";

export type CatalogAvailabilityFilter = "all" | "available" | "unavailable";

export interface CatalogFilters {
  query: string;
  category: string;
  availability: CatalogAvailabilityFilter;
}

export const EMPTY_CATALOG_FILTERS: CatalogFilters = {
  query: "",
  category: "all",
  availability: "all",
};

export function normalizeCatalogSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function filterCatalogItems(
  items: readonly CatalogItem[],
  filters: CatalogFilters,
): CatalogItem[] {
  const query = normalizeCatalogSearch(filters.query);
  const tokens = query.split(" ").filter(Boolean);
  return items.filter((item) => {
    if (filters.category !== "all" && item.category !== filters.category) {
      return false;
    }
    if (filters.availability === "available" && !item.available) return false;
    if (filters.availability === "unavailable" && item.available) return false;
    if (tokens.length === 0) return true;
    const haystack = normalizeCatalogSearch(
      [
        item.name,
        item.category,
        item.description ?? "",
        ...item.dietaryTags,
      ].join(" "),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function isCatalogFilterActive(filters: CatalogFilters): boolean {
  return (
    filters.query.trim().length > 0 ||
    filters.category !== "all" ||
    filters.availability !== "all"
  );
}
