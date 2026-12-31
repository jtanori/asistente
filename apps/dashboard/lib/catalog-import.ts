export const CATALOG_CSV_MAX_BYTES = 200_000;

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

export const CATALOG_CSV_TEMPLATE = `${CATALOG_CSV_HEADERS.join(",")}
"Elemento de ejemplo","general","Descripción de ejemplo",99.50,MXN,true,all_day,"vegetariano;vegano","",false,`;

export type CatalogImportPolicy = "skip" | "append" | "merge";

export interface CatalogImportIssue {
  line?: number;
  path?: string;
  message: string;
}

export interface CatalogImportDuplicate {
  kind: "existing" | "file";
  itemId?: string;
  line?: number;
}

export interface CatalogImportRowData {
  name?: string;
  category?: string;
  price?: number | null;
  currency?: string;
  available?: boolean;
  allergens?: string[];
}

export interface CatalogImportRow {
  line: number;
  data?: CatalogImportRowData;
  issues: CatalogImportIssue[];
  duplicate?: CatalogImportDuplicate;
}

export interface CatalogImportSummary {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
}

export interface CatalogImportPreview {
  ok: boolean;
  summary: CatalogImportSummary;
  rows: CatalogImportRow[];
  defaultCurrency: string;
}
