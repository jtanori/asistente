import type { LockedSafetyRuleId } from "@ab/config";

/** Bilingual copy used by the pipeline. Business voice, no emojis. */

export const HANDOFF_NOTICE: Record<"es" | "en", string> = {
  // Disclosure (H8): the customer is told they are talking to an assistant.
  es: "Gracias por escribir. Estás hablando con un asistente automático; puedo conectarte con una persona cuando lo necesites. Voy a avisar al equipo para que te respondan en unos minutos.",
  en: "Thanks for writing. You're talking to an automated assistant. I can connect you with a person whenever you need — I'll let the team know so they can reply in a few minutes.",
};

export const FALLBACK_NO_HANDOFF: Record<"es" | "en", string> = {
  es: "No tengo esa información aprobada en este momento. Puedo pasar tu mensaje a una persona del equipo.",
  en: "I do not have that approved information right now. I can pass your message to a member of the team.",
};

/** Decline used when human handoff is disabled: never promises a person. */
export const DECLINE_NO_HANDOFF: Record<"es" | "en", string> = {
  es: "No tengo esa información aprobada en este momento. Puedo ayudarte con lo que está en mi conocimiento.",
  en: "I don't have that approved information right now. I can help with what I do know.",
};

/** C2: shown when a staff reply would go out past WhatsApp's 24h window. */
export const SERVICE_WINDOW_MESSAGE: Record<"es" | "en", string> = {
  es: "Han pasado más de 24 horas desde el último mensaje del cliente. WhatsApp ya no permite respuestas libres; el cliente debe escribir de nuevo.",
  en: "More than 24 hours have passed since the customer's last message. WhatsApp no longer allows free-form replies; the customer must write in again.",
};

export const GREETING_REPLY: Record<"es" | "en", string> = {
  es: "Hola, gracias por escribir a la casa. ¿En qué te puedo ayudar?",
  en: "Hello, thanks for writing to the house. How can I help you?",
};

export type FastPathReplyIntent = "greeting" | "thanks" | "bye";

const FAST_PATH_REPLIES: Record<
  FastPathReplyIntent,
  Record<"es" | "en", (businessName: string) => string>
> = {
  greeting: {
    es: (businessName) =>
      `¡Hola! Soy el asistente de ${businessName}. ¿En qué puedo ayudarte?`,
    en: (businessName) =>
      `Hi! I'm the assistant for ${businessName}. How can I help you?`,
  },
  thanks: {
    es: () => "¡Con gusto! ¿Algo más en que pueda ayudarte?",
    en: () => "You're welcome! Anything else I can help with?",
  },
  bye: {
    es: () => "¡Hasta luego! Aquí estaré si necesitas algo.",
    en: () => "Goodbye! I'll be here if you need anything.",
  },
};

export function buildFastPathReply(
  intent: FastPathReplyIntent,
  locale: "es" | "en",
  businessName: string,
): string {
  return FAST_PATH_REPLIES[intent][locale](businessName);
}

/** Locked safety escalation replies (server-enforced; never tenant-editable). */
export const SAFETY_HANDOFF_NOTICE: Record<
  LockedSafetyRuleId,
  Record<"es" | "en", string>
> = {
  allergies: {
    es: "Por seguridad, no puedo confirmar información sobre alergias o alérgenos. Voy a pasar tu consulta a una persona del equipo para que te ayude directamente.",
    en: "For safety, I can't confirm allergy or allergen information. I'm passing your question to a team member so they can help you directly.",
  },
  large_groups: {
    es: "Para grupos de más de 8 personas, una persona del equipo debe revisar tu solicitud. Ya le avisé para que te responda.",
    en: "For groups over 8 guests, a team member needs to review your request. I've let them know so they can reply.",
  },
  private_events: {
    es: "Los eventos privados y el catering los revisa una persona del equipo. Ya le pasé tu mensaje para que te contacte.",
    en: "Private events and catering are handled by a team member. I've passed your message along so they can contact you.",
  },
  reservation_changes: {
    es: "Para cambiar, mover o cancelar una reserva existente, una persona del equipo debe ayudarte. Ya le pasé tu solicitud.",
    en: "To change, move, or cancel an existing reservation, a team member needs to help you. I've passed along your request.",
  },
  complaints_safety: {
    es: "Lamento lo ocurrido. Una persona del equipo debe revisar tu caso directamente; ya le pasé tu mensaje.",
    en: "I'm sorry about that. A team member needs to review your case directly; I've passed along your message.",
  },
  sensitive_topics: {
    es: "Para temas de prensa, proveedores o empleo, una persona del equipo debe responderte. Ya le pasé tu mensaje.",
    en: "For press, supplier, or hiring matters, a team member needs to reply to you. I've passed along your message.",
  },
};

export const SAFETY_NO_HANDOFF_NOTICE: Record<"es" | "en", string> = {
  es: "No puedo responder automáticamente sobre este tema por seguridad. Contacta directamente con el negocio por otro medio.",
  en: "For safety, I can't answer this topic automatically. Please contact the business directly through another channel.",
};
