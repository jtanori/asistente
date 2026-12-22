import type { SupportedLocale } from "@ab/core";

export type FastPathIntent = "greeting" | "thanks" | "bye";

export type FastPathMatch =
  | { kind: "chitchat"; intent: FastPathIntent; locale: SupportedLocale }
  | { kind: "explicit_escalation"; locale: SupportedLocale };

const EDGE = "[\\s¡!¿?.,;:…]*";
const fullMatch = (body: string): RegExp => new RegExp(`^${EDGE}(?:${body})${EDGE}$`, "u");

const CHITCHAT: ReadonlyArray<{
  intent: FastPathIntent;
  locale: SupportedLocale;
  patterns: readonly RegExp[];
}> = [
  {
    intent: "greeting",
    locale: "es",
    patterns: [
      fullMatch("hola+"),
      fullMatch("buenas(?: tardes| noches)?"),
      fullMatch("buenos dias"),
      fullMatch("buen dia"),
      fullMatch("que tal"),
      fullMatch("que onda"),
    ],
  },
  {
    intent: "greeting",
    locale: "en",
    patterns: [
      fullMatch("hi+"),
      fullMatch("hello+"),
      fullMatch("hey+"),
      fullMatch("good (?:morning|afternoon|evening)"),
    ],
  },
  {
    intent: "thanks",
    locale: "es",
    patterns: [
      fullMatch("gracias"),
      fullMatch("muchas gracias"),
      fullMatch("mil gracias"),
      fullMatch("perfecto gracias"),
    ],
  },
  {
    intent: "thanks",
    locale: "en",
    patterns: [
      fullMatch("thanks(?: a lot)?"),
      fullMatch("thank you(?: very much)?"),
      fullMatch("thanks a million"),
    ],
  },
  {
    intent: "bye",
    locale: "es",
    patterns: [
      fullMatch("adios"),
      fullMatch("chao"),
      fullMatch("hasta luego"),
      fullMatch("nos vemos"),
      fullMatch("hasta pronto"),
    ],
  },
  {
    intent: "bye",
    locale: "en",
    patterns: [
      fullMatch("bye+"),
      fullMatch("goodbye"),
      fullMatch("see you(?: later| soon)?"),
      fullMatch("see ya"),
    ],
  },
];

const NEGATED_ESCALATION = [
  /\bno\s+(?:quiero|necesito|deseo|me\s+gustaria|me\s+interesa)\s+(?:hablar|comunicarme|contactar|platicar)\b/,
  /\b(?:i\s+)?(?:do\s+not|don['’]?t|dont|not)\s+want\s+to\s+(?:speak|talk)\b/,
  /\bdo\s+not\s+(?:speak|talk)\b/,
];

const ESCALATION: ReadonlyArray<{ locale: SupportedLocale; patterns: readonly RegExp[] }> = [
  {
    locale: "es",
    patterns: [
      /\b(?:quiero|necesito|deseo|me\s+gustaria|podria|puedo)\s+(?:hablar|comunicarme|contactar|platicar)\s+(?:con\s+)?(?:una?\s+)?(?:persona|humano|agente|operador|representante|asesor|encargado|gerente|alguien)\b/,
      /\b(?:pasame|me\s+pasas|conectame|comunicame)\s+(?:con\s+)?(?:una?\s+)?(?:persona|humano|agente|operador|representante|asesor|alguien)\b/,
      /\b(?:hablar|comunicarme|contactar|platicar)\s+con\s+(?:una?\s+)?(?:persona|humano|agente|operador|representante|asesor|encargado|gerente)\b/,
    ],
  },
  {
    locale: "en",
    patterns: [
      /\b(?:i\s+)?(?:want|need|would\s+like)\s+to\s+(?:speak|talk)\s+(?:to|with)\s+(?:a\s+|an\s+)?(?:human|person|agent|representative|someone|manager)\b/,
      /\b(?:can|could|may)\s+i\s+(?:speak|talk)\s+(?:to|with)\s+(?:a\s+|an\s+)?(?:human|person|agent|representative|someone|manager)\b/,
      /\b(?:speak|talk)\s+(?:to|with)\s+(?:a\s+|an\s+)?(?:human|person|agent|representative|someone|manager)\b/,
      /\b(?:connect|transfer|put)\s+me\s+(?:to|with)\s+(?:a\s+|an\s+)?(?:human|person|agent|representative|someone|manager)\b/,
    ],
  },
];

export function normalizeFastPathText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Pure deterministic Tier 0 rules; only whole-message matches are accepted. */
export function matchFastPath(rawText: string): FastPathMatch | null {
  const text = normalizeFastPathText(rawText);
  if (text.length === 0) return null;

  for (const rule of CHITCHAT) {
    if (rule.patterns.some((pattern) => pattern.test(text))) {
      return { kind: "chitchat", intent: rule.intent, locale: rule.locale };
    }
  }

  if (NEGATED_ESCALATION.some((pattern) => pattern.test(text))) return null;

  for (const rule of ESCALATION) {
    if (rule.patterns.some((pattern) => pattern.test(text))) {
      return { kind: "explicit_escalation", locale: rule.locale };
    }
  }

  return null;
}

export function resolveFastPathLocale(
  locale: SupportedLocale,
  supported: readonly SupportedLocale[],
  defaultLanguage: SupportedLocale,
): SupportedLocale {
  return supported.includes(locale) ? locale : defaultLanguage;
}
