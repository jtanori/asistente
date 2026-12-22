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
