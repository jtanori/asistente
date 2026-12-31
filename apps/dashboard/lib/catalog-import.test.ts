import { describe, expect, it } from "vitest";
import {
  CATALOG_CSV_HEADERS,
  CATALOG_CSV_MAX_BYTES,
  CATALOG_CSV_TEMPLATE,
} from "./catalog-import";

describe("catalog CSV template", () => {
  it("starts with the canonical headers and includes an illustrative row", () => {
    const lines = CATALOG_CSV_TEMPLATE.split("\n");
    expect(lines[0]).toBe(CATALOG_CSV_HEADERS.join(","));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("Elemento de ejemplo");
    expect(lines[1]?.split(",")).toHaveLength(CATALOG_CSV_HEADERS.length);
    expect(CATALOG_CSV_MAX_BYTES).toBe(200_000);
  });
});
