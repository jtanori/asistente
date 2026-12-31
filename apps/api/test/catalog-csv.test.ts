import { describe, expect, it } from "vitest";
import {
  CATALOG_CSV_HEADERS,
  CATALOG_CSV_MAX_BYTES,
  CATALOG_CSV_MAX_ROWS,
  analyzeCatalogCsv,
  catalogCsvDataToValues,
  normalizeCatalogDuplicateKey,
  planCatalogCsvImport,
} from "../src/services/catalog-csv.ts";
import { createCatalogImportRateLimiter } from "../src/services/catalog-import-limiter.ts";

const HEADER = CATALOG_CSV_HEADERS.join(",");

function csv(...rows: string[]): string {
  return [HEADER, ...rows].join("\n");
}

function simpleRow(overrides: Record<number, string> = {}): string {
  const fields = Array.from({ length: 11 }, (_, index) => overrides[index] ?? "");
  return fields.join(",");
}

function analyze(input: string, existingItems: Array<{ id: string; name: string; category: string }> = []) {
  return analyzeCatalogCsv({
    csv: input,
    existingItems,
    defaultCurrency: "MXN",
  });
}

describe("catalog CSV parser and validation", () => {
  it("parses quoted commas, newlines, escaped quotes, BOM and CRLF", () => {
    const content =
      "\ufeff" +
      [
        HEADER.toUpperCase(),
        '"Tacos ""especiales""","mains","Con col, lima\ny salsa",125.50,MXN,TRUE,dinner,"vegetariano;vegano;vegetariano","cacahuates;lácteos",FALSE,2026-12-31',
      ].join("\r\n");
    const result = analyze(content);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.analysis.ok).toBe(true);
    expect(result.analysis.summary).toEqual({
      total: 1,
      valid: 1,
      invalid: 0,
      duplicates: 0,
    });
    const row = result.analysis.rows[0]!;
    expect(row.line).toBe(2);
    expect(row.data).toMatchObject({
      name: 'Tacos "especiales"',
      category: "mains",
      description: "Con col, lima\ny salsa",
      price: 125.5,
      currency: "MXN",
      available: true,
      servicePeriod: "dinner",
      dietaryTags: ["vegetariano", "vegano"],
      allergens: ["cacahuates", "lácteos"],
      allergensReviewed: false,
      seasonalUntil: "2026-12-31",
    });
    expect(catalogCsvDataToValues(row.data!)).toMatchObject({
      priceCents: 12550,
      available: true,
    });
  });

  it("defaults optional fields and currency", () => {
    const result = analyze(
      csv(simpleRow({ 0: "Sopa", 1: "starters", 4: "MXN" })),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const data = result.analysis.rows[0]?.data;
    expect(data).toMatchObject({
      name: "Sopa",
      description: null,
      price: null,
      currency: "MXN",
      available: true,
      servicePeriod: null,
      dietaryTags: [],
      allergens: [],
      allergensReviewed: false,
      seasonalUntil: null,
    });
    const defaulted = analyzeCatalogCsv({
      csv: csv(simpleRow({ 0: "Sopa", 1: "starters" })),
      existingItems: [],
      defaultCurrency: "USD",
    });
    expect(defaulted.ok).toBe(true);
    if (defaulted.ok) {
      expect(defaulted.analysis.rows[0]?.data?.currency).toBe("USD");
    }
  });

  it("rejects malformed quotes, wrong headers, wrong columns and bad values", () => {
    expect(analyze(`${HEADER}\n"Unclosed,mains`)).toMatchObject({
      ok: false,
      failure: { kind: "malformed" },
    });
    expect(analyze(`${HEADER}\n"A"x,mains`)).toMatchObject({
      ok: false,
      failure: { kind: "malformed" },
    });
    expect(analyze("name,category\nA,b")).toMatchObject({
      ok: false,
      failure: { kind: "headers" },
    });
    expect(analyze(`${HEADER.replace("category", "name")}\n${simpleRow()}`)).toMatchObject({
      ok: false,
      failure: { kind: "headers" },
    });
    const swappedHeaders = HEADER.replace(
      "dietary_tags,allergens",
      "allergens,dietary_tags",
    );
    expect(
      analyze(`${swappedHeaders}\n${simpleRow({ 0: "Tacos", 1: "mains", 4: "MXN" })}`),
    ).toMatchObject({
      ok: false,
      failure: { kind: "headers" },
    });
    expect(analyze("")).toMatchObject({ ok: false, failure: { kind: "headers" } });

    const invalid = analyze(
      csv(
        "Solo dos columnas,mains",
        simpleRow({
          1: "mains",
          3: "abc",
          4: "usd",
          5: "maybe",
          7: "v;v",
          8: "x;",
          9: "maybe",
          10: "2026-02-31",
        }),
        simpleRow({
          0: "Bien",
          1: "mains",
          3: "12.50",
          4: "MXN",
          5: "true",
          8: " ",
          10: " ",
        }),
      ),
    );
    expect(invalid.ok).toBe(true);
    if (!invalid.ok) return;
    expect(invalid.analysis.summary).toEqual({
      total: 3,
      valid: 1,
      invalid: 2,
      duplicates: 0,
    });
    const issues = invalid.analysis.rows.flatMap((row) =>
      row.issues.map((issue) => `${row.line}:${issue.path}:${issue.message}`),
    );
    expect(issues).toEqual(
      expect.arrayContaining([
        "2:row:Expected 11 columns, received 2",
        expect.stringContaining("name"),
        expect.stringContaining("price"),
        expect.stringContaining("currency"),
        expect.stringContaining("available"),
        expect.stringContaining("allergens_reviewed"),
        expect.stringContaining("seasonal_until"),
      ]),
    );
  });

  it("enforces byte and row limits", () => {
    expect(
      analyze(`${HEADER}\n${"x".repeat(CATALOG_CSV_MAX_BYTES)}`),
    ).toMatchObject({ ok: false, failure: { kind: "too_large" } });

    const tooManyRows = Array.from(
      { length: CATALOG_CSV_MAX_ROWS + 1 },
      (_, index) => simpleRow({ 0: `Item ${index}`, 1: "cat", 4: "MXN" }),
    );
    expect(analyze(csv(...tooManyRows))).toMatchObject({
      ok: false,
      failure: { kind: "row_limit" },
    });
  });

  it("detects existing and within-file duplicates and applies policies", () => {
    const content = csv(
      simpleRow({ 0: "Tacos", 1: "mains", 4: "MXN" }),
      simpleRow({ 0: "tacos ", 1: " MAINS ", 4: "MXN" }),
      simpleRow({ 0: "Nuevo", 1: "mains", 4: "MXN" }),
    );
    const result = analyze(content, [
      { id: "existing-1", name: "Tacos", category: "Mains" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.analysis.rows[0]?.duplicate).toEqual({
      kind: "existing",
      itemId: "existing-1",
    });
    expect(result.analysis.rows[1]?.duplicate).toEqual({
      kind: "file",
      line: 2,
    });
    expect(result.analysis.rows[2]?.duplicate).toBeUndefined();

    const fileDup = analyze(
      csv(
        simpleRow({ 0: "Nuevo", 1: "mains", 4: "MXN" }),
        simpleRow({ 0: "NUEVO ", 1: " mains ", 4: "MXN" }),
        simpleRow({ 0: "Otro", 1: "mains", 4: "MXN" }),
      ),
    );
    expect(fileDup.ok).toBe(true);
    if (!fileDup.ok) return;
    expect(fileDup.analysis.rows[0]?.duplicate).toBeUndefined();
    expect(fileDup.analysis.rows[1]?.duplicate).toEqual({
      kind: "file",
      line: 2,
    });
    expect(fileDup.analysis.summary.duplicates).toBe(1);

    const existing = [
      { id: "existing-1", name: "Tacos", category: "mains" },
    ];
    const withExisting = analyze(
      csv(
        simpleRow({ 0: "Tacos", 1: "mains", 4: "MXN" }),
        simpleRow({ 0: "Tacos", 1: "mains", 4: "MXN" }),
        simpleRow({ 0: "Nuevo", 1: "mains", 4: "MXN" }),
      ),
      existing,
    );
    expect(withExisting.ok).toBe(true);
    if (!withExisting.ok) return;
    const rows = withExisting.analysis.rows;
    expect(
      planCatalogCsvImport(rows, "skip").map((op) => op.kind),
    ).toEqual(["skip", "skip", "create"]);
    expect(
      planCatalogCsvImport(rows, "append").map((op) => op.kind),
    ).toEqual(["create", "create", "create"]);
    expect(
      planCatalogCsvImport(rows, "merge").map((op) => op.kind),
    ).toEqual(["update", "skip", "create"]);

    const fileDupRows = fileDup.analysis.rows;
    expect(
      planCatalogCsvImport(fileDupRows, "merge").map((op) => op.kind),
    ).toEqual(["create", "skip", "create"]);
    expect(
      planCatalogCsvImport(fileDupRows, "skip").map((op) => op.kind),
    ).toEqual(["create", "skip", "create"]);
    expect(normalizeCatalogDuplicateKey(" Tacos ", " MAINS ")).toBe(
      "tacos\u0000mains",
    );
  });
});

describe("catalog import limiter", () => {
  it("limits per key and resets", () => {
    let current = 1_000;
    const limiter = createCatalogImportRateLimiter({
      max: 2,
      windowMs: 10_000,
      now: () => current,
    });
    expect(limiter.check("tenant:user").allowed).toBe(true);
    expect(limiter.check("tenant:user").allowed).toBe(true);
    const denied = limiter.check("tenant:user");
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSeconds).toBeGreaterThan(0);
    expect(limiter.check("other:user").allowed).toBe(true);
    current += 10_001;
    expect(limiter.check("tenant:user").allowed).toBe(true);
    limiter.reset();
    expect(limiter.check("tenant:user").allowed).toBe(true);
  });
});
