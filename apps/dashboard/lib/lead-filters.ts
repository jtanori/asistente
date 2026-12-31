import type { Lead } from "@/lib/types";

export type LeadStatusFilter =
  | "all"
  | "new"
  | "contacted"
  | "converted"
  | "lost";

export type LeadCompletenessFilter = "all" | "complete" | "incomplete";

export interface LeadFilters {
  query: string;
  status: LeadStatusFilter;
  completeness: LeadCompletenessFilter;
}

export const EMPTY_LEAD_FILTERS: LeadFilters = {
  query: "",
  status: "all",
  completeness: "all",
};

const PAYLOAD_SEARCH_KEYS = [
  "name",
  "service",
  "date",
  "time",
  "partySize",
  "area",
  "notes",
] as const;

export function normalizeLeadSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function leadSearchValues(
  lead: Lead,
  intentLabelFor?: (intent: string) => string,
): string[] {
  const values: string[] = [];
  const add = (value: unknown) => {
    if (typeof value === "string" || typeof value === "number") {
      values.push(String(value));
    }
  };
  add(lead.contactName);
  add(lead.phone);
  for (const key of PAYLOAD_SEARCH_KEYS) add(lead.payload?.[key]);
  if (intentLabelFor && typeof lead.payload?.intent === "string") {
    add(intentLabelFor(lead.payload.intent));
  }
  if (lead.reservation) {
    for (const key of PAYLOAD_SEARCH_KEYS) add(lead.reservation[key]);
  }
  return values;
}

function matchesLeadQuery(
  lead: Lead,
  query: string,
  intentLabelFor?: (intent: string) => string,
): boolean {
  const normalized = normalizeLeadSearch(query);
  if (!normalized) return true;
  const haystack = normalizeLeadSearch(
    leadSearchValues(lead, intentLabelFor).join(" "),
  );
  return normalized.split(" ").every((token) => haystack.includes(token));
}

export function filterLeads(
  leads: readonly Lead[],
  filters: LeadFilters,
  options: {
    isComplete: (lead: Lead) => boolean;
    intentLabelFor?: (intent: string) => string;
  },
): Lead[] {
  return leads.filter((lead) => {
    if (filters.status !== "all" && lead.status !== filters.status) {
      return false;
    }
    if (filters.completeness !== "all") {
      const complete = options.isComplete(lead);
      if (filters.completeness === "complete" && !complete) return false;
      if (filters.completeness === "incomplete" && complete) return false;
    }
    return matchesLeadQuery(lead, filters.query, options.intentLabelFor);
  });
}

export function isLeadFilterActive(filters: LeadFilters): boolean {
  return (
    filters.query.trim().length > 0 ||
    filters.status !== "all" ||
    filters.completeness !== "all"
  );
}
