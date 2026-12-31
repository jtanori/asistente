import type { MarketingLocale } from "@/lib/marketing-routes";
import type { ConversationDemoContent } from "./content-types";

export type MarketingDemoScenarioId = "agency" | "restaurant";

export type MarketingDemoScenario = ConversationDemoContent & {
  id: MarketingDemoScenarioId;
  locale: MarketingLocale;
  /** Prefilled WhatsApp message; the destination is still env-configured. */
  whatsAppMessage: string;
};

const DISCLAIMER: Record<MarketingLocale, string> = {
  es: "Conversación ilustrativa. Las respuestas reales dependen de la configuración de tu negocio.",
  en: "Illustrative conversation. Actual responses depend on your business configuration.",
};

const FALLBACK: Record<MarketingLocale, string> = {
  es: "La cuenta de demostración de WhatsApp estará disponible próximamente.",
  en: "The WhatsApp demo account will be available soon.",
};

const AGENCY_SCENARIOS: Record<MarketingLocale, MarketingDemoScenario> = {
  es: {
    id: "agency",
    locale: "es",
    badge: "Cuenta de demostración",
    title: "Así atiende Wasistant una consulta de servicios.",
    description:
      "Un cliente potencial pregunta por un servicio, Wasistant responde con información aprobada y registra la solicitud para que el equipo dé seguimiento.",
    accountName: "Wasistant Demo · Estudio de servicios",
    roleLabel: "Cuenta de demostración en WhatsApp",
    messages: [
      {
        from: "customer",
        meta: "Cliente potencial",
        text: "Hola, quiero cotizar el diseño de mi marca y una página de inicio para mi negocio.",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "¡Hola! Gracias por escribir. Atendemos servicios de diseño e identidad visual. Para registrar tu solicitud, ¿me compartes tu nombre y qué servicio te interesa?",
      },
      {
        from: "customer",
        meta: "Cliente potencial",
        text: "Soy Ana. Me interesa branding y una página de inicio.",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "Gracias, Ana. Registré tu solicitud de branding y página de inicio para que nuestro equipo la revise. Una persona te contactará para confirmar alcance y siguientes pasos.",
      },
    ],
    status: "Solicitud registrada · Pendiente de contacto del equipo",
    disclaimer: DISCLAIMER.es,
    ctaLabel: "Hablar con Wasistant",
    fallbackText: FALLBACK.es,
    whatsAppMessage:
      "Hola, quiero conocer Wasistant para mi agencia o negocio de servicios.",
  },
  en: {
    id: "agency",
    locale: "en",
    badge: "Demo account",
    title: "See how Wasistant handles a services inquiry.",
    description:
      "A prospect asks about a service; Wasistant answers with approved information and records the request so your team can follow up.",
    accountName: "Wasistant Demo · Services studio",
    roleLabel: "WhatsApp demo account",
    messages: [
      {
        from: "customer",
        meta: "Prospect",
        text: "Hi, I'd like a quote for brand design and a landing page for my business.",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "Hello! Thanks for reaching out. We offer design and visual identity services. To record your request, could you share your name and which service you're interested in?",
      },
      {
        from: "customer",
        meta: "Prospect",
        text: "I'm Ana. I'm interested in branding and a landing page.",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "Thanks, Ana. I recorded your branding and landing page request for our team to review. A person will contact you to confirm scope and next steps.",
      },
    ],
    status: "Request recorded · Pending team follow-up",
    disclaimer: DISCLAIMER.en,
    ctaLabel: "Talk to Wasistant",
    fallbackText: FALLBACK.en,
    whatsAppMessage:
      "Hello, I would like to learn about Wasistant for my agency or service business.",
  },
};

const RESTAURANT_SCENARIOS: Record<MarketingLocale, MarketingDemoScenario> = {
  es: {
    id: "restaurant",
    locale: "es",
    badge: "Cuenta de demostración",
    title: "Así atiende Wasistant una consulta de restaurante.",
    description:
      "Un comensal pregunta por opciones vegetarianas y solicita una mesa; Wasistant responde con la información del negocio y registra la solicitud para que el equipo confirme.",
    accountName: "Wasistant Demo · Restaurante",
    roleLabel: "Cuenta de demostración en WhatsApp",
    messages: [
      {
        from: "customer",
        meta: "Comensal",
        text: "Hola, ¿tienen opciones vegetarianas para cenar?",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "¡Claro! Tenemos risotto de champiñones, pasta primavera y una ensalada mediterránea. ¿Te gustaría conocer los ingredientes?",
      },
      {
        from: "customer",
        meta: "Comensal",
        text: "¡Perfecto! ¿Puedo reservar para dos personas a las 8?",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "Puedo registrar tu solicitud para dos personas a las 8:00 p.m. Nuestro equipo confirmará la disponibilidad.",
      },
    ],
    status: "Solicitud registrada · Pendiente de confirmación del equipo",
    disclaimer: DISCLAIMER.es,
    ctaLabel: "Hablar con Wasistant",
    fallbackText: FALLBACK.es,
    whatsAppMessage: "Hola, quiero conocer Wasistant para mi restaurante.",
  },
  en: {
    id: "restaurant",
    locale: "en",
    badge: "Demo account",
    title: "See how Wasistant handles a restaurant question.",
    description:
      "A diner asks about vegetarian options and requests a table; Wasistant answers with the business's approved information and records the request for the team to confirm.",
    accountName: "Wasistant Demo · Restaurant",
    roleLabel: "WhatsApp demo account",
    messages: [
      {
        from: "customer",
        meta: "Diner",
        text: "Hi, do you have vegetarian options for dinner?",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "Yes! We have mushroom risotto, spring pasta and a Mediterranean salad. Would you like to know the ingredients?",
      },
      {
        from: "customer",
        meta: "Diner",
        text: "Great! Can I book a table for two at 8?",
      },
      {
        from: "assistant",
        meta: "Wasistant",
        text: "I can record your request for two at 8:00 p.m. Our team will confirm availability.",
      },
    ],
    status: "Request recorded · Pending team confirmation",
    disclaimer: DISCLAIMER.en,
    ctaLabel: "Talk to Wasistant",
    fallbackText: FALLBACK.en,
    whatsAppMessage: "Hello, I would like to learn about Wasistant for my restaurant.",
  },
};

const SCENARIOS: Record<
  MarketingDemoScenarioId,
  Record<MarketingLocale, MarketingDemoScenario>
> = {
  agency: AGENCY_SCENARIOS,
  restaurant: RESTAURANT_SCENARIOS,
};

export function getDemoScenario(
  id: MarketingDemoScenarioId,
  locale: MarketingLocale,
): MarketingDemoScenario {
  return SCENARIOS[id][locale];
}

export function listDemoScenarios(): Array<{
  id: MarketingDemoScenarioId;
  locale: MarketingLocale;
}> {
  return (Object.keys(SCENARIOS) as MarketingDemoScenarioId[]).flatMap((id) =>
    (Object.keys(SCENARIOS[id]) as MarketingLocale[]).map((locale) => ({
      id,
      locale,
    })),
  );
}
