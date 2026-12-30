import type { LeadField } from "@ab/core";
import { z } from "zod";

export const verticalIdSchema = z.enum([
  "generic",
  "restaurant",
  "vacationRental",
  "tours",
  "agency",
]);
export type VerticalId = z.infer<typeof verticalIdSchema>;

export const verticalPackSchema = z.object({
  id: verticalIdSchema,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  name: z.object({ es: z.string().min(1), en: z.string().min(1) }),
  description: z.object({ es: z.string().min(1), en: z.string().min(1) }),
  vocabulary: z.object({
    lead: z.object({ es: z.string().min(1), en: z.string().min(1) }),
    leads: z.object({ es: z.string().min(1), en: z.string().min(1) }),
    catalog: z.object({ es: z.string().min(1), en: z.string().min(1) }),
    catalogItem: z.object({ es: z.string().min(1), en: z.string().min(1) }),
  }),
  currencies: z.array(z.string().regex(/^[A-Z]{3}$/)).min(1),
  hoursBlocks: z.array(
    z.object({
      key: z.string().min(1),
      label: z.object({ es: z.string().min(1), en: z.string().min(1) }),
      suggestedOpen: z.string(),
      suggestedClose: z.string(),
      defaultEnabled: z.boolean(),
    }),
  ),
  moduleKey: z.enum(["vacationRental", "tours", "restaurant"]).nullable(),
  defaultCurrency: z.string().regex(/^[A-Z]{3}$/),
  capabilities: z.object({
    hours: z.boolean(),
    catalog: z.boolean(),
    realTimeAvailability: z.boolean(),
  }),
  publishRequirements: z.object({
    address: z.boolean(),
    reservationPolicy: z.boolean(),
    hoursBlock: z.boolean(),
  }),
  defaultLeadFields: z.array(
    z.enum([
      "name",
      "service",
      "date",
      "time",
      "partySize",
    ] as const satisfies readonly LeadField[]),
  ),
});
export type VerticalPack = z.infer<typeof verticalPackSchema>;

const genericPack: VerticalPack = {
  id: "generic",
  version: "1.0.0",
  name: { es: "Otro negocio", en: "Other business" },
  description: {
    es: "Configuración general para cualquier tipo de negocio.",
    en: "General setup for any business type.",
  },
  vocabulary: {
    lead: { es: "Cliente", en: "Lead" },
    leads: { es: "Clientes", en: "Leads" },
    catalog: { es: "Catálogo", en: "Catalog" },
    catalogItem: { es: "Artículo", en: "Item" },
  },
  currencies: ["MXN", "USD", "EUR", "COP", "CRC", "DOP"],
  hoursBlocks: [
    {
      key: "hours",
      label: { es: "Horario", en: "Hours" },
      suggestedOpen: "09:00",
      suggestedClose: "18:00",
      defaultEnabled: false,
    },
  ],
  moduleKey: null,
  defaultCurrency: "MXN",
  capabilities: {
    hours: true,
    catalog: false,
    realTimeAvailability: false,
  },
  publishRequirements: {
    address: false,
    reservationPolicy: false,
    hoursBlock: false,
  },
  defaultLeadFields: ["name", "service", "date", "partySize"],
};

const restaurantPack: VerticalPack = {
  id: "restaurant",
  version: "1.0.0",
  name: { es: "Restaurante", en: "Restaurant" },
  description: {
    es: "Responde sobre tu menú y horarios, y toma solicitudes de reserva.",
    en: "Answers menu and opening-hours questions, and takes reservation requests.",
  },
  vocabulary: {
    lead: { es: "Reserva", en: "Reservation" },
    leads: { es: "Reservas", en: "Reservations" },
    catalog: { es: "Menú", en: "Menu" },
    catalogItem: { es: "Platillo", en: "Dish" },
  },
  currencies: ["MXN", "USD", "EUR", "COP", "CRC", "DOP"],
  hoursBlocks: [
    {
      key: "breakfast",
      label: { es: "Desayuno", en: "Breakfast" },
      suggestedOpen: "08:00",
      suggestedClose: "12:00",
      defaultEnabled: false,
    },
    {
      key: "lunch",
      label: { es: "Comida", en: "Lunch" },
      suggestedOpen: "13:00",
      suggestedClose: "17:00",
      defaultEnabled: true,
    },
    {
      key: "dinner",
      label: { es: "Cena", en: "Dinner" },
      suggestedOpen: "18:00",
      suggestedClose: "23:00",
      defaultEnabled: true,
    },
  ],
  moduleKey: "restaurant",
  defaultCurrency: "MXN",
  capabilities: {
    hours: true,
    catalog: true,
    realTimeAvailability: false,
  },
  publishRequirements: {
    address: true,
    reservationPolicy: true,
    hoursBlock: true,
  },
  defaultLeadFields: ["name", "service", "date", "partySize"],
};

const vacationRentalPack: VerticalPack = {
  id: "vacationRental",
  version: "1.0.0",
  name: { es: "Renta vacacional", en: "Vacation rental" },
  description: {
    es: "Responde preguntas sobre propiedades y toma solicitudes de estancia.",
    en: "Answers property questions and takes stay requests.",
  },
  vocabulary: {
    lead: { es: "Solicitud", en: "Request" },
    leads: { es: "Solicitudes", en: "Requests" },
    catalog: { es: "Propiedades", en: "Properties" },
    catalogItem: { es: "Propiedad", en: "Property" },
  },
  currencies: ["MXN", "USD", "EUR", "COP", "CRC", "DOP"],
  hoursBlocks: [
    {
      key: "checkin",
      label: { es: "Check-in", en: "Check-in" },
      suggestedOpen: "15:00",
      suggestedClose: "20:00",
      defaultEnabled: true,
    },
    {
      key: "support",
      label: { es: "Atención", en: "Support" },
      suggestedOpen: "09:00",
      suggestedClose: "18:00",
      defaultEnabled: false,
    },
  ],
  moduleKey: "vacationRental",
  defaultCurrency: "MXN",
  capabilities: {
    hours: true,
    catalog: true,
    realTimeAvailability: false,
  },
  publishRequirements: {
    address: false,
    reservationPolicy: false,
    hoursBlock: false,
  },
  defaultLeadFields: ["name", "service", "date", "partySize"],
};

const toursPack: VerticalPack = {
  id: "tours",
  version: "1.0.0",
  name: { es: "Tours", en: "Tours" },
  description: {
    es: "Responde preguntas sobre tours y toma solicitudes de reserva.",
    en: "Answers tour questions and takes booking requests.",
  },
  vocabulary: {
    lead: { es: "Solicitud", en: "Request" },
    leads: { es: "Solicitudes", en: "Requests" },
    catalog: { es: "Tours", en: "Tours" },
    catalogItem: { es: "Tour", en: "Tour" },
  },
  currencies: ["MXN", "USD", "EUR", "COP", "CRC", "DOP"],
  hoursBlocks: [
    {
      key: "hours",
      label: { es: "Horario de atención", en: "Office hours" },
      suggestedOpen: "08:00",
      suggestedClose: "18:00",
      defaultEnabled: false,
    },
  ],
  moduleKey: "tours",
  defaultCurrency: "MXN",
  capabilities: {
    hours: true,
    catalog: true,
    realTimeAvailability: false,
  },
  publishRequirements: {
    address: false,
    reservationPolicy: false,
    hoursBlock: false,
  },
  defaultLeadFields: ["name", "service", "date", "partySize"],
};

const agencyPack: VerticalPack = {
  id: "agency",
  version: "1.0.0",
  name: { es: "Agencia", en: "Agency" },
  description: {
    es: "Responde preguntas sobre tus servicios y captura solicitudes de proyectos.",
    en: "Answers questions about your services and captures project inquiries.",
  },
  vocabulary: {
    lead: { es: "Prospecto", en: "Lead" },
    leads: { es: "Prospectos", en: "Leads" },
    catalog: { es: "Servicios", en: "Services" },
    catalogItem: { es: "Servicio", en: "Service" },
  },
  currencies: ["MXN", "USD", "EUR", "COP", "CRC", "DOP"],
  hoursBlocks: [
    {
      key: "hours",
      label: { es: "Horario de oficina", en: "Office hours" },
      suggestedOpen: "09:00",
      suggestedClose: "18:00",
      defaultEnabled: false,
    },
  ],
  moduleKey: null,
  defaultCurrency: "MXN",
  capabilities: {
    hours: true,
    catalog: true,
    realTimeAvailability: false,
  },
  publishRequirements: {
    address: false,
    reservationPolicy: false,
    hoursBlock: false,
  },
  defaultLeadFields: ["name", "service", "date"],
};

export const VERTICAL_PACKS: readonly VerticalPack[] = [
  genericPack,
  restaurantPack,
  vacationRentalPack,
  toursPack,
  agencyPack,
];
export const VERTICAL_PACK_REGISTRY: Record<VerticalId, VerticalPack> = {
  generic: genericPack,
  restaurant: restaurantPack,
  vacationRental: vacationRentalPack,
  tours: toursPack,
  agency: agencyPack,
};

export function getVerticalPack(id: VerticalId): VerticalPack {
  return VERTICAL_PACK_REGISTRY[id] ?? genericPack;
}

export function listVerticalPacks(): readonly VerticalPack[] {
  return VERTICAL_PACKS;
}

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const RESERVATION_POLICY_VALUES = ["recommended", "required", "walk_in_only"] as const;

export const serviceBlockSchema = z
  .object({
    key: z.string().min(1).max(32),
    enabled: z.boolean(),
    days: z.array(z.enum(WEEKDAYS)).default([]),
    open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  })
  .passthrough();
export type ServiceBlock = z.infer<typeof serviceBlockSchema>;

const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "must be a valid calendar date");

export const hoursConfigSchema = z
  .object({
    blocks: z.array(serviceBlockSchema).max(12).default([]),
    lastSeatingMinutesBeforeClose: z.number().int().min(0).max(240).default(0),
    holidayClosures: z.array(calendarDateSchema).max(365).default([]),
  })
  .passthrough();
export type HoursConfig = z.infer<typeof hoursConfigSchema>;

const policyTextSchema = z.string().trim().max(300);
export const policiesConfigSchema = z
  .object({
    reservations: z.enum(RESERVATION_POLICY_VALUES).optional(),
    lateArrival: policyTextSchema.optional(),
    cancellation: policyTextSchema.optional(),
    pets: policyTextSchema.optional(),
    children: policyTextSchema.optional(),
    dressCode: policyTextSchema.optional(),
    takeoutDelivery: policyTextSchema.optional(),
    parking: policyTextSchema.optional(),
    accessibility: policyTextSchema.optional(),
    paymentMethods: z.array(policyTextSchema).max(20).optional(),
    seatingAreas: z.array(policyTextSchema).max(20).optional(),
  })
  .passthrough();
export type PoliciesConfig = z.infer<typeof policiesConfigSchema>;
