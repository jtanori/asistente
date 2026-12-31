import { describe, expect, it } from "vitest";
import {
  EMPTY_CATALOG_FILTERS,
  filterCatalogItems,
  isCatalogFilterActive,
  normalizeCatalogSearch,
} from "./catalog-filters";
import type { CatalogItem } from "./types";

function item(overrides: Partial<CatalogItem>): CatalogItem {
  return {
    id: "cat-1",
    name: "Tacos al pastor",
    description: "Con piña y salsa verde",
    category: "mains",
    price: 125,
    currency: "MXN",
    available: true,
    servicePeriod: "dinner",
    dietaryTags: ["picante"],
    allergens: ["piña"],
    allergensReviewed: true,
    seasonalUntil: null,
    createdAt: "2026-12-27T12:00:00.000Z",
    updatedAt: "2026-12-27T12:00:00.000Z",
    ...overrides,
  };
}

const ITEMS: CatalogItem[] = [
  item({ id: "cat-1" }),
  item({
    id: "cat-2",
    name: "Agua de horchata",
    description: "Bebida fría",
    category: "drinks",
    price: 45,
    currency: "MXN",
    available: false,
    servicePeriod: "all_day",
    dietaryTags: ["vegetariano"],
    allergens: [],
    allergensReviewed: false,
  }),
  item({
    id: "cat-3",
    name: "Ensalada césar",
    description: "Con aderezo cremoso",
    category: "mains",
    price: 150,
    currency: "MXN",
    available: true,
    servicePeriod: "lunch",
    dietaryTags: ["vegetariano"],
    allergens: ["lácteos"],
    allergensReviewed: true,
  }),
];

describe("normalizeCatalogSearch", () => {
  it("folds accents and punctuation, keeping unicode letters", () => {
    expect(normalizeCatalogSearch("  Ensalada CÉSAR  ")).toBe("ensalada cesar");
    expect(normalizeCatalogSearch("王明")).toBe("王明");
  });
});

describe("filterCatalogItems", () => {
  it("matches name, category, description and dietary tags ignoring case/accents", () => {
    const ids = (query: string) =>
      filterCatalogItems(
        ITEMS,
        { ...EMPTY_CATALOG_FILTERS, query },
      ).map((entry) => entry.id);

    expect(ids("TACOS")).toEqual(["cat-1"]);
    expect(ids("pina")).toEqual(["cat-1"]);
    expect(ids("vegetariano")).toEqual(["cat-2", "cat-3"]);
    expect(ids("bebida fria")).toEqual(["cat-2"]);
    expect(ids("王明")).toEqual([]);
    expect(ids("")).toEqual(["cat-1", "cat-2", "cat-3"]);
  });

  it("combines category, availability and query filters without mutating input", () => {
    const snapshot = structuredClone(ITEMS);
    expect(
      filterCatalogItems(ITEMS, {
        query: "",
        category: "mains",
        availability: "all",
      }).map((entry) => entry.id),
    ).toEqual(["cat-1", "cat-3"]);
    expect(
      filterCatalogItems(ITEMS, {
        query: "",
        category: "all",
        availability: "available",
      }).map((entry) => entry.id),
    ).toEqual(["cat-1", "cat-3"]);
    expect(
      filterCatalogItems(ITEMS, {
        query: "",
        category: "all",
        availability: "unavailable",
      }).map((entry) => entry.id),
    ).toEqual(["cat-2"]);
    expect(
      filterCatalogItems(ITEMS, {
        query: "ensalada",
        category: "drinks",
        availability: "all",
      }),
    ).toEqual([]);
    expect(
      filterCatalogItems(ITEMS, {
        query: "tacos",
        category: "mains",
        availability: "available",
      }).map((entry) => entry.id),
    ).toEqual(["cat-1"]);
    expect(ITEMS).toEqual(snapshot);
  });

  it("reports whether any filter is active", () => {
    expect(isCatalogFilterActive(EMPTY_CATALOG_FILTERS)).toBe(false);
    expect(isCatalogFilterActive({ ...EMPTY_CATALOG_FILTERS, query: "  " })).toBe(false);
    expect(isCatalogFilterActive({ ...EMPTY_CATALOG_FILTERS, query: "tacos" })).toBe(true);
    expect(isCatalogFilterActive({ ...EMPTY_CATALOG_FILTERS, category: "mains" })).toBe(true);
    expect(
      isCatalogFilterActive({ ...EMPTY_CATALOG_FILTERS, availability: "available" }),
    ).toBe(true);
  });
});
