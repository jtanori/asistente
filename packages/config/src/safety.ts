import type { SupportedLocale } from "@ab/core";

/**
 * Locked safety escalation rules for V1.
 *
 * These rules are intentionally immutable code: tenant users cannot disable
 * them through Settings, advanced JSON, or the API. Server enforcement lives
 * in apps/api (live pipeline and preview) and runs before normal AI replies.
 */
export const LOCKED_SAFETY_RULES = [
  {
    id: "allergies",
    name: { es: "Alergias y temas médicos", en: "Allergies and medical topics" },
    description: {
      es: "Cualquier consulta sobre alergias, alérgenos o seguridad alimentaria médica entra siempre en el flujo de seguridad: pasa a una persona si el traspaso está activo o se rechaza con aviso de seguridad si está desactivado.",
      en: "Any question about allergies, allergens, or medical food safety always enters the safety flow: it goes to a person when handoff is active, or gets a safety refusal when handoff is disabled.",
    },
  },
  {
    id: "large_groups",
    name: { es: "Grupos grandes", en: "Large groups" },
    description: {
      es: "Solicitudes para más de 8 personas entran siempre en el flujo de seguridad: pasan a una persona si el traspaso está activo o se rechazan con aviso de seguridad si está desactivado.",
      en: "Requests for more than 8 guests always enter the safety flow: they go to a person when handoff is active, or get a safety refusal when handoff is disabled.",
    },
  },
  {
    id: "private_events",
    name: { es: "Eventos privados y catering", en: "Private events and catering" },
    description: {
      es: "Eventos privados, catering o compras del lugar entran siempre en el flujo de seguridad: pasan a una persona si el traspaso está activo o se rechazan con aviso de seguridad si está desactivado.",
      en: "Private events, catering or venue buyouts always enter the safety flow: they go to a person when handoff is active, or get a safety refusal when handoff is disabled.",
    },
  },
  {
    id: "reservation_changes",
    name: { es: "Cambios de reserva", en: "Reservation changes" },
    description: {
      es: "Cambiar, mover o cancelar una reserva existente entra siempre en el flujo de seguridad y el asistente nunca modifica reservas: pasa a una persona si el traspaso está activo o se rechaza con aviso de seguridad si está desactivado.",
      en: "Changing, moving, or cancelling an existing reservation always enters the safety flow and the assistant never edits reservations: it goes to a person when handoff is active, or gets a safety refusal when handoff is disabled.",
    },
  },
  {
    id: "complaints_safety",
    name: { es: "Quejas, errores y seguridad alimentaria", en: "Complaints, errors and food safety" },
    description: {
      es: "Quejas, reembolsos, cobros incorrectos o problemas de seguridad alimentaria entran siempre en el flujo de seguridad: pasan a una persona si el traspaso está activo o se rechazan con aviso de seguridad si está desactivado.",
      en: "Complaints, refunds, billing errors, or food-safety issues always enter the safety flow: they go to a person when handoff is active, or get a safety refusal when handoff is disabled.",
    },
  },
  {
    id: "sensitive_topics",
    name: { es: "Prensa, proveedores y empleo", en: "Press, suppliers and jobs" },
    description: {
      es: "Contacto de prensa, proveedores, vacantes o solicitudes de empleo entran siempre en el flujo de seguridad: pasan a una persona si el traspaso está activo o se rechazan con aviso de seguridad si está desactivado.",
      en: "Press, supplier, hiring, or job-application requests always enter the safety flow: they go to a person when handoff is active, or get a safety refusal when handoff is disabled.",
    },
  },
] as const;

export type LockedSafetyRule = (typeof LOCKED_SAFETY_RULES)[number];
export type LockedSafetyRuleId = LockedSafetyRule["id"];

export interface LockedSafetyMatch {
  ruleId: LockedSafetyRuleId;
  locale: SupportedLocale;
}

const RULE_ORDER: readonly LockedSafetyRuleId[] = LOCKED_SAFETY_RULES.map(
  (rule) => rule.id,
);

const RULE_PATTERNS: Record<
  Exclude<LockedSafetyRuleId, "large_groups">,
  ReadonlyArray<{ locale: SupportedLocale; pattern: RegExp }>
> = {
  allergies: [
    {
      locale: "es",
      pattern:
        /\b(?:alergi[ao]s?|alergic[oa]s?|alergen[oa]s?|anafilaxia|celiac[oa]s?|celiaquia)\b/,
    },
    {
      locale: "en",
      pattern: /\b(?:allerg(?:y|ies|ic|en|ens)|anaphylaxis|celiac|coeliac)\b/,
    },
  ],
  private_events: [
    {
      locale: "es",
      pattern:
        /\b(?:evento privado|eventos privados|evento corporativo|eventos corporativos|catering|banquete|banquetes|compra de restaurante|renta del lugar|salon privado para evento)\b/,
    },
    {
      locale: "en",
      pattern:
        /\b(?:private event|private events|corporate event|corporate events|catering|banquet|banquets|buyout|buy out|venue buyout)\b/,
    },
  ],
  reservation_changes: [
    {
      locale: "es",
      pattern:
        /\b(?:cambiar|modificar|cancelar|mover|reprogramar)\s+(?:(?:mi|la|una|el|nuestra|nuestro)\s+)?(?:reserva|reservacion)\b/,
    },
    {
      locale: "en",
      pattern:
        /\b(?:change|modify|cancel|move|reschedule)\s+(?:(?:my|our|the|a|an)\s+)?(?:reservation|booking)\b/,
    },
  ],
  complaints_safety: [
    {
      locale: "es",
      pattern:
        /\b(?:quejas?|reclamos?|reclamaciones?|intoxicaciones?|intoxicad[oa]|me enferme|me enfermo|alimentos? en mal estado|comida en mal estado|reembolsos?|devoluciones|cobros? incorrectos?|cargos? incorrectos?|error en (?:la )?cuenta)\b/,
    },
    {
      locale: "en",
      pattern:
        /\b(?:complaints?|food poisoning|poisoned|got sick|became ill|ill after (?:eating|dinner|lunch)|bad food|refunds?|chargebacks?|wrong charges?|billing errors?|incorrect charges?)\b/,
    },
  ],
  sensitive_topics: [
    {
      locale: "es",
      pattern:
        /\b(?:prensa|periodista|periodico|periodicos|proveedor|proveedores|vacante|vacantes|empleo|curriculum|entrevista de trabajo|solicitud de empleo|busco trabajo|buscando trabajo|buscar trabajo|quiero trabajar (?:aqui|con ustedes|en el restaurante)|aplicar (?:a|para) (?:un|una|el|la)?\s*(?:trabajo|empleo|vacante)|postularme (?:a|para) (?:un|una|el|la)?\s*(?:trabajo|empleo|vacante))\b/,
    },
    {
      locale: "en",
      pattern:
        /\b(?:journalist|journalists|reporter|reporters|press inquiry|press office|the press|supplier|suppliers|vendor|vendors|hiring|job opening|job application|job application|apply for (?:a|the)?\s*(?:job|position|role)|careers?|employment|send (?:my|your|a|an)?\s*(?:resume|cv)|attach (?:my|your|a|an)?\s*(?:resume|cv)|submit (?:my|your|a|an)?\s*(?:resume|cv))\b/,
    },
  ],
};
export function normalizeLockedSafetyText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function matchLargeGroup(normalized: string): SupportedLocale | null {
  const timeOrDateGuard = "(?!\\s*(?:de\\b|del\\b|a\\s+las\\b|am\\b|pm\\b|horas?\\b|minutos?\\b|dias?\\b|dollars?\\b|pesos?\\b))";
  const esRules: Array<{ pattern: RegExp; threshold: (n: number) => boolean }> = [
    {
      pattern:
        /\b(?:mas de|superior a)\s+(\d{1,3})\s*(?:personas|comensales|adultos|invitados|gente)\b/,
      threshold: (n) => n >= 8,
    },
    {
      pattern:
        /\b(?:para|somos|grupo de|mesa para|reserv(?:ar|a) para)\s+(\d{1,3})\s*(?:personas|comensales|adultos|invitados|gente)\b/,
      threshold: (n) => n > 8,
    },
    {
      pattern: new RegExp(
        `\\b(?:mesa para|reserv(?:ar|a) para|grupo de|somos)\\s+(\\d{1,3})${timeOrDateGuard}`,
      ),
      threshold: (n) => n > 8,
    },
    {
      pattern: /\b(\d{1,3})\s+(?:personas|comensales|adultos|invitados)\b/,
      threshold: (n) => n > 8,
    },
  ];
  for (const rule of esRules) {
    const match = normalized.match(rule.pattern);
    if (match?.[1] && rule.threshold(Number(match[1]))) return "es";
  }

  const enRules: Array<{ pattern: RegExp; threshold: (n: number) => boolean }> = [
    {
      pattern:
        /\b(?:more than|over)\s+(\d{1,3})\s+(?:people|guests|persons|adults)\b/,
      threshold: (n) => n >= 8,
    },
    {
      pattern: /\b(?:party|group)\s+of\s+(\d{1,3})\b/,
      threshold: (n) => n > 8,
    },
    {
      pattern: new RegExp(
        `\\b(?:table|reservation|booking|dinner)\\s+for\\s+(\\d{1,3})${timeOrDateGuard.replace("dollars?\\b|pesos?\\b", "oclock\\b|o'clock\\b|dollars?\\b|pesos?\\b")}`,
      ),
      threshold: (n) => n > 8,
    },
    {
      pattern: /\bfor\s+(\d{1,3})\s*(?:people|guests|persons|adults)\b/,
      threshold: (n) => n > 8,
    },
    {
      pattern: /\b(\d{1,3})\s+(?:people|guests|persons|adults)\b/,
      threshold: (n) => n > 8,
    },
  ];
  for (const rule of enRules) {
    const match = normalized.match(rule.pattern);
    if (match?.[1] && rule.threshold(Number(match[1]))) return "en";
  }
  return null;
}

const ENGLISH_HINT_WORDS = new Set([
  "i",
  "am",
  "is",
  "are",
  "do",
  "does",
  "can",
  "could",
  "you",
  "your",
  "we",
  "have",
  "what",
  "when",
  "where",
  "how",
  "my",
  "the",
  "an",
  "for",
  "to",
  "of",
  "please",
  "want",
  "need",
  "would",
  "like",
  "table",
  "booking",
  "reservation",
]);

function hintLocale(normalized: string): SupportedLocale {
  const words = normalized.split(" ").filter(Boolean);
  let hits = 0;
  for (const word of words) if (ENGLISH_HINT_WORDS.has(word)) hits += 1;
  return hits > 0 ? "en" : "es";
}

export function matchLockedSafetyRule(text: string): LockedSafetyMatch | null {
  const normalized = normalizeLockedSafetyText(text);
  if (normalized.length === 0) return null;
  const preferred = hintLocale(normalized);

  for (const ruleId of RULE_ORDER) {
    if (ruleId === "large_groups") {
      const locale = matchLargeGroup(normalized);
      if (locale) return { ruleId, locale };
      continue;
    }
    const patterns = RULE_PATTERNS[ruleId];
    const ordered = [
      ...patterns.filter((entry) => entry.locale === preferred),
      ...patterns.filter((entry) => entry.locale !== preferred),
    ];
    for (const entry of ordered) {
      if (entry.pattern.test(normalized)) {
        return { ruleId, locale: entry.locale };
      }
    }
  }
  return null;
}

export function lockedSafetyRuleById(id: string): LockedSafetyRule | null {
  return LOCKED_SAFETY_RULES.find((rule) => rule.id === id) ?? null;
}
