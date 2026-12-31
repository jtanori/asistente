import { describe, expect, it } from "vitest";
import {
  EMPTY_LEAD_FILTERS,
  filterLeads,
  isLeadFilterActive,
  normalizeLeadSearch,
} from "./lead-filters";
import type { Lead } from "./types";

function lead(overrides: Partial<Lead>): Lead {
  return {
    id: "lead-1",
    status: "new",
    payload: { intent: "booking_request" },
    createdAt: "2026-12-27T12:00:00.000Z",
    contactName: "María López",
    phone: "+5215550000001",
    ...overrides,
  };
}

const LEADS: Lead[] = [
  lead({
    id: "lead-1",
    status: "new",
    payload: {
      intent: "booking_request",
      service: "Cena privada",
      date: "2026-05-15",
      time: "20:00",
      partySize: 4,
      notes: "Mesa junto a la ventana",
    },
    contactName: "María López",
    phone: "+5215550000001",
    complete: true,
  }),
  lead({
    id: "lead-2",
    status: "contacted",
    payload: { intent: "service_inquiry", service: "Tour" },
    contactName: "Carlos Ruiz",
    phone: "+5215550000002",
    complete: false,
  }),
  lead({
    id: "lead-3",
    status: "converted",
    payload: { intent: "booking_request" },
    contactName: "Ana Peña",
    phone: "+5215550000003",
    reservation: {
      name: "Ana Peña",
      service: "Propiedad frente al mar",
      date: "2026-06-01",
      time: "15:00",
      partySize: 2,
      area: null,
      notes: "Llegada tarde",
      proposedTime: null,
      complete: true,
    },
    complete: true,
  }),
  lead({
    id: "lead-4",
    status: "lost",
    payload: { intent: "other" },
    contactName: "王明",
    phone: "+8613800000000",
    complete: false,
  }),
];

const OPTIONS = {
  isComplete: (entry: Lead) => Boolean(entry.complete),
  intentLabelFor: (intent: string) =>
    intent === "booking_request" ? "Reserva" : "Consulta",
};

describe("normalizeLeadSearch", () => {
  it("folds accents and punctuation and collapses whitespace", () => {
    expect(normalizeLeadSearch("  MarÍA   López  ")).toBe("maria lopez");
    expect(normalizeLeadSearch("+52 1555-0000")).toBe("52 1555 0000");
  });
});

describe("filterLeads", () => {
  it("matches name, phone, payload fields, reservation fields and intent label", () => {
    const ids = (query: string) =>
      filterLeads(
        LEADS,
        { ...EMPTY_LEAD_FILTERS, query },
        OPTIONS,
      ).map((entry) => entry.id);

    expect(ids("maria")).toEqual(["lead-1"]);
    expect(ids("0002")).toEqual(["lead-2"]);
    expect(ids("cena privada")).toEqual(["lead-1"]);
    expect(ids("ventana")).toEqual(["lead-1"]);
    expect(ids("propiedad mar")).toEqual(["lead-3"]);
    expect(ids("2026-06-01")).toEqual(["lead-3"]);
    expect(ids("reserva")).toEqual(["lead-1", "lead-3"]);
    expect(ids("王明")).toEqual(["lead-4"]);
    expect(ids("zzz")).toEqual([]);
    expect(ids("")).toEqual(["lead-1", "lead-2", "lead-3", "lead-4"]);
  });

  it("combines status, completeness and query filters without mutating input", () => {
    const snapshot = structuredClone(LEADS);
    expect(
      filterLeads(
        LEADS,
        { query: "", status: "contacted", completeness: "all" },
        OPTIONS,
      ).map((entry) => entry.id),
    ).toEqual(["lead-2"]);
    expect(
      filterLeads(
        LEADS,
        { query: "", status: "all", completeness: "complete" },
        OPTIONS,
      ).map((entry) => entry.id),
    ).toEqual(["lead-1", "lead-3"]);
    expect(
      filterLeads(
        LEADS,
        { query: "maria", status: "all", completeness: "incomplete" },
        OPTIONS,
      ),
    ).toEqual([]);
    expect(
      filterLeads(
        LEADS,
        { query: "maria", status: "new", completeness: "complete" },
        OPTIONS,
      ).map((entry) => entry.id),
    ).toEqual(["lead-1"]);
    expect(LEADS).toEqual(snapshot);
  });

  it("reports whether any filter is active", () => {
    expect(isLeadFilterActive(EMPTY_LEAD_FILTERS)).toBe(false);
    expect(isLeadFilterActive({ ...EMPTY_LEAD_FILTERS, query: "  " })).toBe(false);
    expect(isLeadFilterActive({ ...EMPTY_LEAD_FILTERS, query: "ana" })).toBe(true);
    expect(isLeadFilterActive({ ...EMPTY_LEAD_FILTERS, status: "lost" })).toBe(true);
    expect(
      isLeadFilterActive({ ...EMPTY_LEAD_FILTERS, completeness: "complete" }),
    ).toBe(true);
  });
});
