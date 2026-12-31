export const CATALOG_CSV_HEADERS = [
  "name",
  "category",
  "description",
  "price",
  "currency",
  "available",
  "service_period",
  "dietary_tags",
  "allergens",
  "allergens_reviewed",
  "seasonal_until",
] as const;

export const CATALOG_CSV_MAX_BYTES = 200_000;
export const CATALOG_CSV_MAX_ROWS = 300;
export const CATALOG_CSV_MAX_TAGS = 30;
export const CATALOG_CSV_MAX_TAG_LENGTH = 40;

export type CatalogCsvDuplicatePolicy = "skip" | "append" | "merge";

export interface CatalogCsvIssue {
  line?: number;
  path?: string;
  message: string;
}

export interface CatalogCsvData {
  name: string;
  category: string;
  description: string | null;
  price: number | null;
  currency: string;
  available: boolean;
  servicePeriod: string | null;
  dietaryTags: string[];
  allergens: string[];
  allergensReviewed: boolean;
  seasonalUntil: string | null;
}

export interface CatalogCsvDuplicate {
  kind: "existing" | "file";
  itemId?: string;
  line?: number;
}

export interface CatalogCsvRowResult {
  line: number;
  data?: CatalogCsvData;
  issues: CatalogCsvIssue[];
  duplicate?: CatalogCsvDuplicate;
}

export interface CatalogCsvSummary {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
}

export interface CatalogCsvAnalysis {
  ok: boolean;
  summary: CatalogCsvSummary;
  rows: CatalogCsvRowResult[];
}

export type CatalogCsvFailureKind =
  | "too_large"
  | "malformed"
  | "headers"
  | "row_limit";

export type CatalogCsvFailure = {
  kind: CatalogCsvFailureKind;
  issues: CatalogCsvIssue[];
};

export type CatalogCsvParseResult =
  | { ok: true; analysis: CatalogCsvAnalysis }
  | { ok: false; failure: CatalogCsvFailure };

export interface CatalogCsvExistingItem {
  id: string;
  name: string;
  category: string;
}

export type CatalogCsvImportOperation =
  | { kind: "create"; line: number; data: CatalogCsvData }
  | { kind: "update"; line: number; itemId: string; data: CatalogCsvData }
  | { kind: "skip"; line: number; reason: "duplicate" };

interface RawRecord {
  line: number;
  fields: string[];
}

function isCalendarDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function normalizeCatalogDuplicateKey(
  name: string,
  category: string,
): string {
  return `${name.trim().toLowerCase()}\u0000${category.trim().toLowerCase()}`;
}

function parseRecords(
  text: string,
): { ok: true; records: RawRecord[] } | { ok: false; issue: CatalogCsvIssue } {
  const records: RawRecord[] = [];
  let field = "";
  let fields: string[] = [];
  let inQuotes = false;
  let quoteClosed = false;
  let rowStarted = false;
  let line = 1;
  let rowStartLine = 1;
  let index = 0;

  while (index < text.length) {
    const char = text[index]!;
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
        } else {
          inQuotes = false;
          quoteClosed = true;
          index += 1;
        }
      } else {
        field += char;
        if (char === "\n") line += 1;
        index += 1;
      }
      continue;
    }

    if (quoteClosed) {
      if (char === ",") {
        fields.push(field);
        field = "";
        quoteClosed = false;
        rowStarted = true;
        index += 1;
        continue;
      }
      if (char === "\r" || char === "\n") {
        fields.push(field);
        records.push({ line: rowStartLine, fields });
        fields = [];
        field = "";
        quoteClosed = false;
        rowStarted = false;
        if (char === "\r" && text[index + 1] === "\n") index += 2;
        else index += 1;
        line += 1;
        rowStartLine = line;
        continue;
      }
      return {
        ok: false,
        issue: {
          line,
          path: "csv",
          message: "Unexpected character after closing quote",
        },
      };
    }

    if (char === '"') {
      if (field.length === 0) {
        inQuotes = true;
        rowStarted = true;
        index += 1;
        continue;
      }
      return {
        ok: false,
        issue: {
          line,
          path: "csv",
          message: "Unexpected quote in unquoted field",
        },
      };
    }

    if (char === ",") {
      fields.push(field);
      field = "";
      rowStarted = true;
      index += 1;
      continue;
    }

    if (char === "\r" || char === "\n") {
      if (rowStarted || field.length > 0 || fields.length > 0) {
        fields.push(field);
        records.push({ line: rowStartLine, fields });
      }
      fields = [];
      field = "";
      rowStarted = false;
      if (char === "\r" && text[index + 1] === "\n") index += 2;
      else index += 1;
      line += 1;
      rowStartLine = line;
      continue;
    }

    field += char;
    rowStarted = true;
    index += 1;
  }

  if (inQuotes) {
    return {
      ok: false,
      issue: {
        line: rowStartLine,
        path: "csv",
        message: "Unclosed quoted field",
      },
    };
  }
  if (quoteClosed || rowStarted || field.length > 0 || fields.length > 0) {
    fields.push(field);
    records.push({ line: rowStartLine, fields });
  }
  return { ok: true, records };
}

function parseBoolean(
  value: string,
  fallback: boolean,
): { value: boolean } | { error: true } {
  const normalized = value.trim().toLowerCase();
  if (normalized === "") return { value: fallback };
  if (normalized === "true") return { value: true };
  if (normalized === "false") return { value: false };
  return { error: true };
}

function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(";")) {
    const tag = part.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }
  return tags;
}

function parseRow(
  record: RawRecord,
  defaultCurrency: string,
): CatalogCsvRowResult {
  const issues: CatalogCsvIssue[] = [];
  if (record.fields.length !== CATALOG_CSV_HEADERS.length) {
    return {
      line: record.line,
      issues: [
        {
          line: record.line,
          path: "row",
          message: `Expected ${CATALOG_CSV_HEADERS.length} columns, received ${record.fields.length}`,
        },
      ],
    };
  }

  const [
    rawName,
    rawCategory,
    rawDescription,
    rawPrice,
    rawCurrency,
    rawAvailable,
    rawServicePeriod,
    rawDietaryTags,
    rawAllergens,
    rawAllergensReviewed,
    rawSeasonalUntil,
  ] = record.fields;

  const fail = (path: string, message: string) => {
    issues.push({ line: record.line, path, message });
  };

  const name = rawName?.trim() ?? "";
  if (!name) fail("name", "must be required");
  else if (name.length > 120) fail("name", "must be at most 120 characters");

  const category = rawCategory?.trim() ?? "";
  if (!category) fail("category", "must be required");
  else if (category.length > 48) fail("category", "must be at most 48 characters");

  const descriptionText = rawDescription?.trim() ?? "";
  const description = descriptionText === "" ? null : descriptionText;
  if (description && description.length > 1000) {
    fail("description", "must be at most 1000 characters");
  }

  let price: number | null = null;
  const priceText = rawPrice?.trim() ?? "";
  if (priceText !== "") {
    if (!/^\d+(\.\d+)?$/.test(priceText)) {
      fail("price", "must be a non-negative decimal");
    } else {
      price = Number(priceText);
      if (!Number.isFinite(price) || price > 9_999_999) {
        fail("price", "must be between 0 and 9999999");
      }
    }
  }

  let currency = rawCurrency?.trim() ?? "";
  if (currency === "") currency = defaultCurrency;
  if (!/^[A-Z]{3}$/.test(currency)) {
    fail("currency", "must be a 3-letter uppercase currency code");
  }

  const availableParsed = parseBoolean(rawAvailable ?? "", true);
  if ("error" in availableParsed) fail("available", "must be true or false");
  const available = "value" in availableParsed ? availableParsed.value : true;

  const serviceText = rawServicePeriod?.trim() ?? "";
  const servicePeriod = serviceText === "" ? null : serviceText;
  if (servicePeriod && servicePeriod.length > 64) {
    fail("service_period", "must be at most 64 characters");
  }

  const parseTagList = (path: string, raw: string | undefined): string[] => {
    const tags = parseTags(raw ?? "");
    if (tags.length > CATALOG_CSV_MAX_TAGS) {
      fail(path, `must have at most ${CATALOG_CSV_MAX_TAGS} values`);
    }
    if (tags.some((tag) => tag.length > CATALOG_CSV_MAX_TAG_LENGTH)) {
      fail(path, `each value must be at most ${CATALOG_CSV_MAX_TAG_LENGTH} characters`);
    }
    return tags;
  };
  const dietaryTags = parseTagList("dietary_tags", rawDietaryTags);
  const allergens = parseTagList("allergens", rawAllergens);

  const reviewedParsed = parseBoolean(rawAllergensReviewed ?? "", false);
  if ("error" in reviewedParsed) {
    fail("allergens_reviewed", "must be true or false");
  }
  const allergensReviewed =
    "value" in reviewedParsed ? reviewedParsed.value : false;

  const seasonalText = rawSeasonalUntil?.trim() ?? "";
  const seasonalUntil = seasonalText === "" ? null : seasonalText;
  if (
    seasonalUntil &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(seasonalUntil) ||
      !isCalendarDate(seasonalUntil))
  ) {
    fail("seasonal_until", "must be a valid YYYY-MM-DD date");
  }

  if (issues.length > 0) {
    return { line: record.line, issues };
  }

  return {
    line: record.line,
    issues: [],
    data: {
      name,
      category,
      description,
      price,
      currency,
      available,
      servicePeriod,
      dietaryTags,
      allergens,
      allergensReviewed,
      seasonalUntil,
    },
  };
}

export function analyzeCatalogCsv(input: {
  csv: string;
  existingItems: readonly CatalogCsvExistingItem[];
  defaultCurrency?: string;
}): CatalogCsvParseResult {
  if (Buffer.byteLength(input.csv, "utf8") > CATALOG_CSV_MAX_BYTES) {
    return {
      ok: false,
      failure: {
        kind: "too_large",
        issues: [
          { path: "csv", message: `CSV exceeds ${CATALOG_CSV_MAX_BYTES} bytes` },
        ],
      },
    };
  }

  const csv = input.csv.startsWith("\ufeff") ? input.csv.slice(1) : input.csv;
  if (csv.includes("\0")) {
    return {
      ok: false,
      failure: {
        kind: "malformed",
        issues: [{ path: "csv", message: "CSV contains a NUL character" }],
      },
    };
  }

  const parsedRecords = parseRecords(csv);
  if (!parsedRecords.ok) {
    return {
      ok: false,
      failure: { kind: "malformed", issues: [parsedRecords.issue] },
    };
  }
  const [headerRecord, ...dataRecords] = parsedRecords.records;
  if (!headerRecord) {
    return {
      ok: false,
      failure: {
        kind: "headers",
        issues: [{ path: "headers", message: "CSV header row is required" }],
      },
    };
  }
  const normalizedHeaders = headerRecord.fields.map((header) =>
    header.trim().toLowerCase(),
  );
  const expected = [...CATALOG_CSV_HEADERS];
  const headerIssues: CatalogCsvIssue[] = [];
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    headerIssues.push({
      line: headerRecord.line,
      path: "headers",
      message: "CSV headers must be unique",
    });
  }
  const expectedSet = new Set<string>(expected);
  const missing = expected.filter((header) => !normalizedHeaders.includes(header));
  const unknown = normalizedHeaders.filter((header) => !expectedSet.has(header));
  if (missing.length > 0 || unknown.length > 0 || normalizedHeaders.length !== expected.length) {
    headerIssues.push({
      line: headerRecord.line,
      path: "headers",
      message: `CSV headers must be exactly: ${expected.join(",")}`,
    });
  }
  if (headerIssues.length > 0) {
    return { ok: false, failure: { kind: "headers", issues: headerIssues } };
  }
  if (dataRecords.length > CATALOG_CSV_MAX_ROWS) {
    return {
      ok: false,
      failure: {
        kind: "row_limit",
        issues: [
          {
            path: "rows",
            message: `CSV must have at most ${CATALOG_CSV_MAX_ROWS} data rows`,
          },
        ],
      },
    };
  }

  const defaultCurrency = input.defaultCurrency ?? "MXN";
  const rows = dataRecords.map((record) => parseRow(record, defaultCurrency));

  const existingByKey = new Map<string, string>();
  for (const item of input.existingItems) {
    const key = normalizeCatalogDuplicateKey(item.name, item.category);
    if (!existingByKey.has(key)) existingByKey.set(key, item.id);
  }
  const seenInFile = new Map<string, number>();
  for (const row of rows) {
    if (!row.data) continue;
    const key = normalizeCatalogDuplicateKey(row.data.name, row.data.category);
    const existingId = existingByKey.get(key);
    if (existingId) {
      row.duplicate = { kind: "existing", itemId: existingId };
    } else if (seenInFile.has(key)) {
      row.duplicate = { kind: "file", line: seenInFile.get(key) };
    } else {
      seenInFile.set(key, row.line);
    }
  }

  const invalid = rows.filter((row) => row.issues.length > 0).length;
  const summary: CatalogCsvSummary = {
    total: rows.length,
    valid: rows.length - invalid,
    invalid,
    duplicates: rows.filter((row) => Boolean(row.duplicate)).length,
  };
  return {
    ok: true,
    analysis: { ok: invalid === 0, summary, rows },
  };
}

export function planCatalogCsvImport(
  rows: readonly CatalogCsvRowResult[],
  policy: CatalogCsvDuplicatePolicy,
): CatalogCsvImportOperation[] {
  const operations: CatalogCsvImportOperation[] = [];
  for (const row of rows) {
    if (!row.data || row.issues.length > 0) continue;
    if (policy === "append") {
      operations.push({ kind: "create", line: row.line, data: row.data });
      continue;
    }
    if (row.duplicate) {
      if (
        policy === "merge" &&
        row.duplicate.kind === "existing" &&
        row.duplicate.itemId
      ) {
        operations.push({
          kind: "update",
          line: row.line,
          itemId: row.duplicate.itemId,
          data: row.data,
        });
      } else {
        operations.push({ kind: "skip", line: row.line, reason: "duplicate" });
      }
      continue;
    }
    operations.push({ kind: "create", line: row.line, data: row.data });
  }
  return operations;
}

export function catalogCsvDataToValues(data: CatalogCsvData) {
  return {
    name: data.name,
    description: data.description,
    category: data.category,
    priceCents:
      data.price === null ? null : Math.round(data.price * 100),
    currency: data.currency,
    available: data.available,
    servicePeriod: data.servicePeriod,
    dietaryTags: data.dietaryTags,
    allergens: data.allergens,
    allergensReviewed: data.allergensReviewed,
    seasonalUntil: data.seasonalUntil,
  };
}
