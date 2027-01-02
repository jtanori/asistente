import { describe, expect, it } from "vitest";
import { createTranslator } from "./i18n";
import { isReservationLead, reservationFieldsForLead } from "./inbox";
import type { Lead } from "./types";

const t = createTranslator("es");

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

describe("isReservationLead", () => {
  it("uses booking intent as authoritative evidence for API-shaped leads", () => {
    expect(isReservationLead(lead({}))).toBe(true);
    expect(isReservationLead(lead({ payload: { intent: "booking_request" } }))).toBe(true);
    expect(
      isReservationLead(
        lead({
          payload: { intent: "service_inquiry", service: "tour" },
          reservation: {
            name: "Carlos",
            date: null,
            time: null,
            partySize: null,
            service: "tour",
            area: null,
            notes: null,
            proposedTime: null,
            complete: false,
          },
        }),
      ),
    ).toBe(false);
    expect(isReservationLead(lead({ payload: { intent: "other" } }))).toBe(false);
  });
});

describe("reservationFieldsForLead", () => {
  it("uses real payload fields when no structured reservation exists", () => {
    const rows = reservationFieldsForLead(
      lead({
        payload: {
          intent: "booking_request",
          date: "fin de semana",
          partySize: 4,
          missingFields: ["time"],
        },
      }),
      t,
    );
    expect(rows).toEqual([
      { label: "Intención", value: "Reserva" },
      { label: "Fecha", value: "fin de semana" },
      { label: "Personas", value: "4" },
      { label: "Faltan", value: "Hora" },
    ]);
  });

  it("prefers structured reservation values and never invents missing fields", () => {
    const rows = reservationFieldsForLead(
      lead({
        payload: { intent: "booking_request", partySize: 2 },
        reservation: {
          name: "Ana Peña",
          date: "2026-06-01",
          time: "15:00",
          partySize: 4,
          service: null,
          area: "Terraza",
          notes: null,
          proposedTime: null,
          complete: true,
        },
      }),
      t,
    );
    expect(rows).toEqual([
      { label: "Intención", value: "Reserva" },
      { label: "Fecha", value: "2026-06-01" },
      { label: "Hora", value: "15:00" },
      { label: "Personas", value: "4" },
      { label: "Área", value: "Terraza" },
    ]);
  });
});
