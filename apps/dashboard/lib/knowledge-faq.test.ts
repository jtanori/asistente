import { describe, expect, it } from "vitest";
import {
  findDuplicateKnowledgeItems,
  knowledgeFormSnapshotKey,
  knowledgeIssueFieldId,
  normalizeKnowledgeQuestion,
} from "./knowledge-faq";
import type { KnowledgeItem } from "./types";

function item(overrides: Partial<KnowledgeItem>): KnowledgeItem {
  return {
    id: "kn-1",
    locale: "es",
    category: "Horarios",
    question: "¿A qué hora es el check-in?",
    answer: "A las 15:00.",
    status: "published",
    updatedAt: "2026-12-27T12:00:00.000Z",
    ...overrides,
  };
}

const ITEMS: KnowledgeItem[] = [
  item({ id: "kn-1" }),
  item({
    id: "kn-2",
    locale: "en",
    category: "Parking",
    question: "Is parking included?",
    answer: "Yes.",
    status: "draft",
  }),
  item({
    id: "kn-3",
    locale: "es",
    question: "¿Aceptan mascotas?",
    status: "archived",
  }),
];

describe("normalizeKnowledgeQuestion", () => {
  it("trims, lowercases, folds accents, removes punctuation and collapses whitespace", () => {
    expect(normalizeKnowledgeQuestion("  ¿A qué   HORA es el check-in?  ")).toBe(
      "a que hora es el check in",
    );
    expect(normalizeKnowledgeQuestion("¿Aceptan MASCOTAS?")).toBe(
      "aceptan mascotas",
    );
    expect(normalizeKnowledgeQuestion("   ")).toBe("");
  });
});

describe("findDuplicateKnowledgeItems", () => {
  it("matches same-locale active questions after normalization", () => {
    expect(
      findDuplicateKnowledgeItems(ITEMS, {
        question: "a que hora es el check-in",
        locale: "es",
      }).map((entry) => entry.id),
    ).toEqual(["kn-1"]);
  });

  it("does not match the item being edited", () => {
    expect(
      findDuplicateKnowledgeItems(ITEMS, {
        question: "¿A qué hora es el check-in?",
        locale: "es",
        excludeId: "kn-1",
      }),
    ).toEqual([]);
  });

  it("does not warn across locales or for archived/empty questions", () => {
    expect(
      findDuplicateKnowledgeItems(ITEMS, {
        question: "¿A qué hora es el check-in?",
        locale: "en",
      }),
    ).toEqual([]);
    expect(
      findDuplicateKnowledgeItems(ITEMS, {
        question: "¿Aceptan mascotas?",
        locale: "es",
      }),
    ).toEqual([]);
    expect(
      findDuplicateKnowledgeItems(ITEMS, { question: "  ?? ", locale: "es" }),
    ).toEqual([]);
  });
});

describe("knowledgeIssueFieldId", () => {
  it("maps known field paths and leaves unknown paths non-interactive", () => {
    expect(knowledgeIssueFieldId("category")).toBe("categoria");
    expect(knowledgeIssueFieldId("locale")).toBe("idioma");
    expect(knowledgeIssueFieldId("question")).toBe("pregunta");
    expect(knowledgeIssueFieldId("answer")).toBe("respuesta");
    expect(knowledgeIssueFieldId("pairId")).toBeNull();
    expect(knowledgeIssueFieldId("other")).toBeNull();
  });
});

describe("knowledgeFormSnapshotKey", () => {
  const base = {
    id: null,
    category: "General",
    locale: "es",
    question: "¿Hay kayaks?",
    answer: "Sí.",
    updatedAt: null,
  };

  it("changes on every field or identity change", () => {
    expect(knowledgeFormSnapshotKey({ ...base })).toBe(knowledgeFormSnapshotKey(base));
    expect(knowledgeFormSnapshotKey({ ...base, category: "Servicios" })).not.toBe(
      knowledgeFormSnapshotKey(base),
    );
    expect(knowledgeFormSnapshotKey({ ...base, question: "¿Hay kayaks? " })).not.toBe(
      knowledgeFormSnapshotKey(base),
    );
    expect(knowledgeFormSnapshotKey({ ...base, locale: "en" })).not.toBe(
      knowledgeFormSnapshotKey(base),
    );
    expect(knowledgeFormSnapshotKey({ ...base, id: "kn-1" })).not.toBe(
      knowledgeFormSnapshotKey(base),
    );
  });
});
