import { intentLabel, leadFieldLabel, leadStatusLabel } from "./format";
import type { MessageKey, Translator } from "./i18n";
import type { Lead, Owner } from "./types";

export type InboxTab = "conversaciones" | "clientes";

export const INBOX_FILTERS: ReadonlyArray<{
  value: "" | Owner;
  labelKey: MessageKey;
}> = [
  { value: "", labelKey: "inbox.filter.all" },
  { value: "automated", labelKey: "inbox.filter.assistant" },
  { value: "handoff_requested", labelKey: "inbox.filter.needsAttention" },
  { value: "human_owned", labelKey: "inbox.filter.mine" },
];

export function parseOwnerParam(value: string | null): "" | Owner {
  if (value === "automated" || value === "handoff_requested" || value === "human_owned") {
    return value;
  }
  return "";
}

export function parseTabParam(value: string | null): InboxTab {
  return value === "clientes" ? "clientes" : "conversaciones";
}

export function parseConversationParam(value: string | null): string | null {
  return value && value.trim().length > 0 ? value : null;
}

export function inboxHref(input: {
  owner?: "" | Owner;
  conversationId?: string | null;
  tab?: InboxTab;
}): string {
  const params = new URLSearchParams();
  if (input.owner) params.set("owner", input.owner);
  if (input.tab === "clientes") params.set("tab", "clientes");
  if (input.conversationId) params.set("c", input.conversationId);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

const PAYLOAD_ORDER = [
  "intent",
  "name",
  "service",
  "date",
  "partySize",
  "missingFields",
] as const;

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(stringifyValue).filter(Boolean).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function formatLeadPayload(
  payload: Record<string, unknown>,
  t: Translator,
): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  const seen = new Set<string>();

  for (const key of PAYLOAD_ORDER) {
    if (!(key in payload)) continue;
    seen.add(key);
    const raw = payload[key];
    if (key === "intent") {
      const value =
        typeof raw === "string" ? intentLabel(raw, t) : stringifyValue(raw);
      if (value) rows.push({ label: t("leadPayload.intent"), value });
    } else if (key === "missingFields") {
      const value = Array.isArray(raw)
        ? raw
            .filter((item): item is string => typeof item === "string")
            .map((item) => leadFieldLabel(item, t))
            .join(", ")
        : stringifyValue(raw);
      if (value) rows.push({ label: t("leadPayload.missingFields"), value });
    } else if (key === "partySize") {
      const value = stringifyValue(raw);
      if (value) rows.push({ label: leadFieldLabel("partySize", t), value });
    } else {
      const value = stringifyValue(raw);
      if (value) rows.push({ label: leadFieldLabel(key, t), value });
    }
  }

  for (const [key, raw] of Object.entries(payload)) {
    if (seen.has(key)) continue;
    const value = stringifyValue(raw);
    if (value) rows.push({ label: key, value });
  }

  return rows;
}

export function leadsForPhone(leads: Lead[], phone: string): Lead[] {
  return leads.filter((lead) => lead.phone === phone);
}

export function leadStatusLabelFor(status: string, t: Translator): string {
  return leadStatusLabel(status, t);
}
