import { describe, expect, it } from "vitest";
import { filterKnowledgeItems, normalizeKnowledgeSearch } from "./knowledge-filters";
import type { KnowledgeItem } from "./types";

function item(overrides: Partial<KnowledgeItem>): KnowledgeItem {
  return {
    id: "kn-1",
    locale: "es",
    category: "General",
    question: "¿A qué hora abren?",
    answer: "A las 9:00.",
    status: "published",
    updatedAt: "2026-12-27T12:00:00.000Z",
    ...overrides,
  };
}

const ITEMS: KnowledgeItem[] = [
  item({ id: "kn-1", locale: "es", category: "Horarios", question: "¿A qué hora abren?", answer: "A las 9:00." }),
  item({ id: "kn-2", locale: "en", category: "Parking", question: "Is parking included?", answer: "Yes.", status: "draft" }),
  item({ id: "kn-3", locale: "es", category: "Horarios", question: "¿Aceptan mascotas?", answer: "Sí.", status: "archived" }),
];

const BASE = { statusFilter: "active" as const, localeFilter: "all" as const, categoryFilter: "all", query: "" };

describe("filterKnowledgeItems", () => {
  it("excludes archived items from active status", () => {
    expect(filterKnowledgeItems(ITEMS, BASE).map((entry) => entry.id)).toEqual(["kn-1", "kn-2"]);
  });

  it("filters by status, locale, category and accent-insensitive search", () => {
    expect(
      filterKnowledgeItems(ITEMS, { ...BASE, statusFilter: "published", localeFilter: "es", categoryFilter: "Horarios" }).map((entry) => entry.id),
    ).toEqual(["kn-1"]);
    expect(
      filterKnowledgeItems(ITEMS, { ...BASE, query: "a que hora" }).map((entry) => entry.id),
    ).toEqual(["kn-1"]);
    expect(
      filterKnowledgeItems(ITEMS, { ...BASE, statusFilter: "archived", query: "mascotas" }).map((entry) => entry.id),
    ).toEqual(["kn-3"]);
  });

  it("returns empty when query matches nothing and normalizes diacritics", () => {
    expect(filterKnowledgeItems(ITEMS, { ...BASE, query: "zzz" })).toEqual([]);
    expect(normalizeKnowledgeSearch("  ¿A qué HORA?  ")).toBe("¿a que hora?");
  });
});
