import type { MarketingLocale } from "./marketing-routes";

export type MarketingInquiryIndustry =
  | "services"
  | "restaurants"
  | "vacation-rentals"
  | "tours-experiences"
  | "hotels"
  | "other";

export type ContactPageContent = {
  locale: MarketingLocale;
  meta: { title: string; description: string };
  badge: string;
  title: string;
  description: string;
  formTitle: string;
  formDescription: string;
  fields: {
    name: { label: string; placeholder: string };
    businessName: { label: string; placeholder: string };
    email: { label: string; placeholder: string };
    phone: { label: string; placeholder: string; hint: string };
    industry: { label: string; placeholder: string };
    message: { label: string; placeholder: string; hint: string };
  };
  industries: Array<{ value: MarketingInquiryIndustry; label: string }>;
  consent: {
    label: string;
    privacyLinkLabel: string;
    privacyHref: string;
  };
  submitLabel: string;
  pendingLabel: string;
  success: {
    title: string;
    description: string;
    backLabel: string;
    backHref: string;
    againLabel: string;
  };
  side: {
    title: string;
    points: string[];
    note: string;
  };
  errors: {
    formTitle: string;
    nameRequired: string;
    businessNameRequired: string;
    emailRequired: string;
    emailInvalid: string;
    phoneInvalid: string;
    industryRequired: string;
    messageMin: string;
    consentRequired: string;
    rateLimited: string;
    unavailable: string;
  };
};

const INDUSTRY_VALUES: MarketingInquiryIndustry[] = [
  "services",
  "restaurants",
  "vacation-rentals",
  "tours-experiences",
  "hotels",
  "other",
];

const INDUSTRY_LABELS: Record<
  MarketingLocale,
  Record<MarketingInquiryIndustry, string>
> = {
  es: {
    services: "Agencia o negocio de servicios",
    restaurants: "Restaurante",
    "vacation-rentals": "Renta vacacional",
    "tours-experiences": "Tours y experiencias",
    hotels: "Hotel u hospitalidad",
    other: "Otro tipo de negocio",
  },
  en: {
    services: "Agency or service business",
    restaurants: "Restaurant",
    "vacation-rentals": "Vacation rental",
    "tours-experiences": "Tours and experiences",
    hotels: "Hotel or hospitality",
    other: "Other business type",
  },
};

const CONTENT: Record<MarketingLocale, ContactPageContent> = {
  es: {
    locale: "es",
    meta: {
      title: "Contacto e información de precios — Wasistant",
      description:
        "Cuéntanos sobre tu negocio y te compartiremos información sobre Wasistant y sus siguientes pasos.",
    },
    badge: "Hablemos de tu negocio",
    title: "Solicita información sobre Wasistant.",
    description:
      "Completa el formulario y nuestro equipo te contactará para conocer tus necesidades, resolver tus dudas y compartirte información de precios y puesta en marcha.",
    formTitle: "Cuéntanos qué necesitas",
    formDescription:
      "Usaremos estos datos únicamente para responder a tu solicitud. No compartas contraseñas ni información sensible.",
    fields: {
      name: { label: "Nombre", placeholder: "Tu nombre" },
      businessName: { label: "Negocio", placeholder: "Nombre de tu negocio" },
      email: { label: "Correo electrónico", placeholder: "tu@negocio.com" },
      phone: {
        label: "Teléfono o WhatsApp",
        placeholder: "+52 1 55 5555 5555",
        hint: "Opcional. Solo lo usamos para contactarte sobre tu solicitud.",
      },
      industry: { label: "Tipo de negocio", placeholder: "Selecciona una opción" },
      message: {
        label: "Cuéntanos sobre tu negocio",
        placeholder:
          "¿Qué servicios o productos ofreces y qué te gustaría resolver con Wasistant?",
        hint: "Mínimo 10 caracteres. No incluyas datos de clientes.",
      },
    },
    industries: INDUSTRY_VALUES.map((value) => ({
      value,
      label: INDUSTRY_LABELS.es[value],
    })),
    consent: {
      label:
        "Acepto que Wasistant use mis datos para contactarme sobre esta solicitud. Consulta el aviso de privacidad.",
      privacyLinkLabel: "Aviso de privacidad",
      privacyHref: "/privacy-policy",
    },
    submitLabel: "Enviar solicitud",
    pendingLabel: "Enviando solicitud…",
    success: {
      title: "Recibimos tu solicitud.",
      description:
        "Gracias por escribirnos. Nuestro equipo revisará tu mensaje y te contactará por correo o teléfono para dar seguimiento.",
      backLabel: "Volver a servicios",
      backHref: "/services",
      againLabel: "Enviar otra solicitud",
    },
    side: {
      title: "¿Qué sigue?",
      points: [
        "Revisamos la información de tu negocio y tu mensaje.",
        "Te contactamos para conocer tus necesidades y resolver dudas.",
        "Te compartimos información de precios, implementación y siguientes pasos.",
      ],
      note: "¿Quieres ver primero cómo atiende Wasistant? Visita la sección de demostración en la página de servicios.",
    },
    errors: {
      formTitle: "Revisa los campos marcados.",
      nameRequired: "Escribe tu nombre.",
      businessNameRequired: "Escribe el nombre de tu negocio.",
      emailRequired: "Escribe tu correo electrónico.",
      emailInvalid: "Escribe un correo electrónico válido.",
      phoneInvalid: "Escribe un teléfono válido o déjalo vacío.",
      industryRequired: "Selecciona el tipo de negocio.",
      messageMin: "Cuéntanos un poco más (mínimo 10 caracteres).",
      consentRequired: "Acepta el uso de tus datos para contactarte.",
      rateLimited:
        "Recibimos varias solicitudes desde tu conexión. Inténtalo de nuevo más tarde.",
      unavailable:
        "No pudimos enviar tu solicitud en este momento. Inténtalo de nuevo.",
    },
  },
  en: {
    locale: "en",
    meta: {
      title: "Contact and pricing information — Wasistant",
      description:
        "Tell us about your business and we will share information about Wasistant and next steps.",
    },
    badge: "Let's talk about your business",
    title: "Request information about Wasistant.",
    description:
      "Fill out the form and our team will contact you to understand your needs, answer questions and share pricing and setup information.",
    formTitle: "Tell us what you need",
    formDescription:
      "We use this information only to respond to your request. Do not share passwords or sensitive information.",
    fields: {
      name: { label: "Name", placeholder: "Your name" },
      businessName: { label: "Business", placeholder: "Your business name" },
      email: { label: "Email", placeholder: "you@business.com" },
      phone: {
        label: "Phone or WhatsApp",
        placeholder: "+52 1 55 5555 5555",
        hint: "Optional. We only use it to contact you about your request.",
      },
      industry: { label: "Business type", placeholder: "Select an option" },
      message: {
        label: "Tell us about your business",
        placeholder:
          "What services or products do you offer, and what would you like Wasistant to help with?",
        hint: "At least 10 characters. Do not include customer data.",
      },
    },
    industries: INDUSTRY_VALUES.map((value) => ({
      value,
      label: INDUSTRY_LABELS.en[value],
    })),
    consent: {
      label:
        "I agree that Wasistant may use my information to contact me about this request. See the privacy notice.",
      privacyLinkLabel: "Privacy notice",
      privacyHref: "/privacy-policy",
    },
    submitLabel: "Send request",
    pendingLabel: "Sending request…",
    success: {
      title: "We received your request.",
      description:
        "Thanks for reaching out. Our team will review your message and contact you by email or phone to follow up.",
      backLabel: "Back to services",
      backHref: "/en/services",
      againLabel: "Send another request",
    },
    side: {
      title: "What happens next?",
      points: [
        "We review your business information and message.",
        "We contact you to understand your needs and answer questions.",
        "We share pricing, implementation and next-step information.",
      ],
      note: "Want to see how Wasistant responds first? Visit the demonstration section on the services page.",
    },
    errors: {
      formTitle: "Please review the marked fields.",
      nameRequired: "Enter your name.",
      businessNameRequired: "Enter your business name.",
      emailRequired: "Enter your email address.",
      emailInvalid: "Enter a valid email address.",
      phoneInvalid: "Enter a valid phone number or leave it empty.",
      industryRequired: "Select a business type.",
      messageMin: "Tell us a little more (at least 10 characters).",
      consentRequired: "Agree to let us use your information to contact you.",
      rateLimited:
        "We received several requests from your connection. Please try again later.",
      unavailable: "We could not send your request right now. Please try again.",
    },
  },
};

export function getContactPageContent(locale: MarketingLocale): ContactPageContent {
  return CONTENT[locale];
}

export function contactAlternates(): { es: string; en: string; xDefault: string } {
  return { es: "/contact", en: "/en/contact", xDefault: "/contact" };
}
