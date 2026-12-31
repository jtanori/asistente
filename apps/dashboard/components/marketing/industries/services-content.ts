import type { MarketingLocale } from "@/lib/marketing-routes";
import type { IndustryPageContent } from "../content-types";
import { getDemoScenario } from "../demo-scenarios";

export const SERVICES_CONTENT: Record<MarketingLocale, IndustryPageContent> = {
  es: {
    slug: "services",
    locale: "es",
    meta: {
      title: "Wasistant para agencias y negocios de servicios — Cada consulta merece una buena respuesta",
      description:
        "Wasistant atiende las consultas de tu agencia en español e inglés, responde con la información real de tus servicios y registra cada solicitud para que tu equipo dé seguimiento.",
    },
    hero: {
      badge: "Para agencias y negocios de servicios",
      title: "Cada consulta merece una buena respuesta.",
      description:
        "Wasistant atiende los mensajes de tu agencia en español e inglés, responde con la información real de tus servicios y registra cada solicitud para que tu equipo dé seguimiento.",
      primaryLabel: "Conoce a Wasistant",
      secondaryLabel: "Cómo funciona",
      audienceNote:
        "Para agencias de diseño, marketing, consultoría y servicios profesionales",
      image: {
        src: "/marketing/services-studio.jpg",
        alt: "Estudio de servicios profesionales",
      },
      preview: {
        accountName: "Wasistant Demo · Estudio de servicios",
        roleLabel: "Asistente bilingüe · En línea",
        messages: [
          {
            from: "customer",
            text: "Hola, ¿hacen branding y páginas web para restaurantes?",
          },
          {
            from: "assistant",
            text: "¡Hola! Sí, ofrecemos branding, identidad visual y páginas web. ¿Te gustaría registrar una solicitud para que nuestro equipo revise tu proyecto?",
          },
          {
            from: "customer",
            text: "Sí, me interesa para mi cafetería.",
          },
          {
            from: "assistant",
            text: "Perfecto. Puedo registrar tu solicitud para que una persona de nuestro equipo te contacte y confirme el alcance.",
          },
        ],
        status: "Solicitud registrada · Pendiente de contacto del equipo",
      },
    },
    benefits: {
      title: "Que tu equipo no pierda oportunidades mientras trabaja en proyectos.",
      intro:
        "Wasistant atiende las preguntas repetidas y organiza las solicitudes entrantes sin prometer lo que tu agencia no puede cumplir.",
      items: [
        {
          icon: "clock",
          title: "Responde preguntas frecuentes en segundos",
          body: "Horarios, servicios, procesos, ubicación y formas de contacto reciben respuesta clara incluso cuando estás en una junta o fuera de horario.",
        },
        {
          icon: "book",
          title: "Habla con la información real de tu agencia",
          body: "Usa únicamente los servicios, precios o políticas que aprobaste. Si no tiene una respuesta confirmada, no improvisa.",
        },
        {
          icon: "users",
          title: "Captura solicitudes y escala a una persona",
          body: "Cuando una consulta pide cotización, requiere criterio humano o es un caso especial, la conversación pasa a tu equipo con el contexto.",
        },
      ],
    },
    showcase: {
      eyebrow: "Capacidades reales",
      title: "Un asistente para atender consultas, no para inventar promesas.",
      bands: [
        {
          index: "01",
          label: "Conoce tu agencia",
          title: "Tu información de servicios, siempre a la mano",
          body: "Organiza servicios, alcance, horarios y políticas en una base aprobada. Wasistant responde con esa información real en cada conversación.",
          bullets: ["Servicios y procesos", "Horarios y cobertura", "Políticas y siguientes pasos"],
          panelTitle: "Base de conocimiento · Estudio de servicios",
          panelItems: [
            { label: "Servicios", value: "Branding, diseño web y consultoría" },
            { label: "Horarios", value: "Lun a Vie · 9:00 a 18:00 h" },
            { label: "Solicitudes", value: "Cotizaciones y proyectos escalan al equipo" },
          ],
        },
        {
          index: "02",
          label: "Entiende a tus clientes",
          title: "Español e inglés en la misma conversación",
          body: "Detecta el idioma de cada mensaje y responde con naturalidad aunque el cliente cambie de idioma a mitad del chat, manteniendo el contexto.",
          bullets: ["Detección de idioma", "Contexto entre mensajes", "Seguimiento claro"],
          panelTitle: "Conversación bilingüe",
          panelItems: [
            { label: "Cliente · ES", value: "“¿Atienden proyectos en Guadalajara?”" },
            { label: "Wasistant · ES", value: "“Sí, trabajamos con proyectos locales y remotos.”" },
            { label: "Cliente · EN", value: "“Can we schedule a discovery call?”" },
          ],
        },
        {
          index: "03",
          label: "Involucra a tu equipo",
          title: "Bandeja y traspaso humano con contexto",
          body: "Cuando una consulta necesita criterio, una persona toma el control y el asistente se pausa hasta que decidan devolverla.",
          bullets: ["Bandeja compartida", "Traspaso con historial", "Control humano"],
          panelTitle: "Bandeja del negocio · Solicitud de proyecto",
          panelItems: [
            { label: "Regla activa", value: "Cotizaciones personalizadas escalan a persona" },
            { label: "Contexto", value: "Servicio, nombre y correo capturados" },
            { label: "Estado", value: "Pendiente de contacto del equipo" },
          ],
        },
      ],
    },
    demo: getDemoScenario("agency", "es"),
    howItWorks: {
      eyebrow: "Implementación acompañada",
      title: "No te dejamos solo configurando tecnología.",
      steps: [
        {
          number: "01.",
          title: "Conocemos tu agencia",
          body: "Reunimos tus servicios, alcance, horarios, políticas y preferencias de atención.",
        },
        {
          number: "02.",
          title: "Configuramos y probamos",
          body: "Personalizamos Wasistant y revisamos contigo cómo responde a tus clientes.",
        },
        {
          number: "03.",
          title: "Empieza a atender",
          body: "Una vez listo, Wasistant comienza a atender conversaciones y apoyar a tu equipo.",
        },
      ],
    },
    trust: {
      eyebrow: "Confianza y control operativo",
      title: "Tu agencia tiene sus reglas. Wasistant las respeta.",
      points: [
        "Usa únicamente la información aprobada de tus servicios.",
        "No inventa precios, alcances ni compromisos.",
        "Las solicitudes complejas o inciertas pasan a tu equipo.",
        "Los cambios de configuración se revisan y publican.",
      ],
      rulesTitle: "Reglas activas",
      rules: [
        {
          title: "Cotizaciones personalizadas",
          detail: "Registra la solicitud y avisa al equipo",
          tone: "accent",
        },
        {
          title: "Cambios de alcance",
          detail: "Escala a una persona del equipo",
          tone: "default",
        },
        {
          title: "Servicios no aprobados",
          detail: "No promete lo que no está en la base",
          tone: "default",
        },
      ],
      exampleTitle: "Ejemplo de escalación",
      exampleCustomer:
        "“Hola, necesito una campaña para cinco sucursales, ¿me pueden cotizar?”",
      exampleReply:
        "“Puedo registrar tu solicitud para que nuestro equipo revise el alcance y te contacte. ¿Me compartes tu nombre y correo?”",
    },
    faq: {
      eyebrow: "Dudas comunes",
      title: "Preguntas frecuentes",
      intro:
        "Lo que necesitas saber sobre WhatsApp Business, control de respuestas, solicitudes y puesta en marcha para tu agencia.",
      items: [
        {
          question: "¿Wasistant administra mi CRM o mis proyectos?",
          answer:
            "No. Wasistant atiende consultas con tu información aprobada, registra solicitudes y escala la conversación a tu equipo. No administra un CRM ni un tablero de proyectos.",
        },
        {
          question: "¿Puedo conectar mi número actual de WhatsApp Business?",
          answer:
            "Sí. Revisamos contigo tu número actual y te acompañamos en el proceso para conectarlo correctamente con WhatsApp Business y Meta.",
        },
        {
          question: "¿Wasistant confirma cotizaciones o proyectos por sí solo?",
          answer:
            "No. Registra la solicitud con los detalles que el cliente comparte y la entrega a tu equipo para que una persona revise alcance, tiempos y confirmación.",
        },
        {
          question: "¿Qué pasa si no sabe una respuesta?",
          answer:
            "No inventa datos ni precios. Lo comunica con claridad y escala la conversación a una persona de tu equipo.",
        },
        {
          question: "¿Puedo tomar una conversación manualmente?",
          answer:
            "Sí. Desde la bandeja del negocio puedes intervenir en cualquier chat, responder directamente y devolverlo al asistente cuando termines.",
        },
        {
          question: "¿Cómo atiende en español e inglés?",
          answer:
            "Detecta el idioma automáticamente en cada mensaje y puede cambiar entre español e inglés dentro de la misma conversación manteniendo el contexto.",
        },
        {
          question: "¿Cómo funciona el cobro de Wasistant?",
          answer:
            "Es una sola solución compuesta por una implementación inicial de pago único más una suscripción mensual por el servicio continuo. Solicita información de precios con nuestro equipo.",
        },
      ],
    },
    finalCta: {
      title: "Cada consulta merece una buena respuesta.",
      body: "Deja que Wasistant reciba y organice las consultas de tu agencia mientras tu equipo se enfoca en el trabajo.",
      primaryLabel: "Solicitar información de precios",
      secondaryLabel: "Conoce a Wasistant",
    },
    footer: {
      description:
        "Recepcionista bilingüe de WhatsApp para agencias y negocios de servicios.",
    },
  },
  en: {
    slug: "services",
    locale: "en",
    meta: {
      title: "Wasistant for agencies and service businesses — Every inquiry deserves a good answer",
      description:
        "Wasistant handles your agency's inquiries in Spanish and English, answers with approved information about your services and records each request for your team to follow up.",
    },
    hero: {
      badge: "For agencies and service businesses",
      title: "Every inquiry deserves a good answer.",
      description:
        "Wasistant handles your agency's messages in Spanish and English, answers with the real information about your services and records each request for your team to follow up.",
      primaryLabel: "Meet Wasistant",
      secondaryLabel: "How it works",
      audienceNote:
        "For design, marketing, consulting and professional service agencies",
      image: {
        src: "/marketing/services-studio.jpg",
        alt: "Professional services studio",
      },
      preview: {
        accountName: "Wasistant Demo · Services studio",
        roleLabel: "Bilingual assistant · Online",
        messages: [
          {
            from: "customer",
            text: "Hi, do you do branding and websites for restaurants?",
          },
          {
            from: "assistant",
            text: "Hello! Yes, we offer branding, visual identity and websites. Would you like to record a request so our team can review your project?",
          },
          {
            from: "customer",
            text: "Yes, I'm interested for my coffee shop.",
          },
          {
            from: "assistant",
            text: "Perfect. I can record your request so a member of our team contacts you to confirm scope.",
          },
        ],
        status: "Request recorded · Pending team follow-up",
      },
    },
    benefits: {
      title: "Your team doesn't have to miss opportunities while working on projects.",
      intro:
        "Wasistant answers repeat questions and organizes incoming requests without promising work your agency cannot deliver.",
      items: [
        {
          icon: "clock",
          title: "Answer common questions in seconds",
          body: "Hours, services, process, location and contact options get a clear answer even when you are in a meeting or off the clock.",
        },
        {
          icon: "book",
          title: "Speaks with your agency's approved information",
          body: "Uses only the services, prices or policies you approved. If it does not have a confirmed answer, it does not improvise.",
        },
        {
          icon: "users",
          title: "Capture requests and escalate to a person",
          body: "When an inquiry needs a quote, human judgment or special handling, the conversation moves to your team with context.",
        },
      ],
    },
    showcase: {
      eyebrow: "Real capabilities",
      title: "An assistant for handling inquiries, not inventing promises.",
      bands: [
        {
          index: "01",
          label: "Knows your agency",
          title: "Your service information, always at hand",
          body: "Organize services, scope, hours and policies in an approved knowledge base. Wasistant answers with that real information in every conversation.",
          bullets: ["Services and process", "Hours and coverage", "Policies and next steps"],
          panelTitle: "Knowledge base · Services studio",
          panelItems: [
            { label: "Services", value: "Branding, web design and consulting" },
            { label: "Hours", value: "Mon to Fri · 9:00 to 18:00" },
            { label: "Requests", value: "Quotes and projects escalate to the team" },
          ],
        },
        {
          index: "02",
          label: "Understands your clients",
          title: "Spanish and English in the same conversation",
          body: "Detects each message's language and replies naturally even when a client switches language mid-chat, keeping the context.",
          bullets: ["Language detection", "Context across messages", "Clear follow-up"],
          panelTitle: "Bilingual conversation",
          panelItems: [
            { label: "Client · ES", value: "“¿Atienden proyectos en Guadalajara?”" },
            { label: "Wasistant · ES", value: "“Sí, trabajamos con proyectos locales y remotos.”" },
            { label: "Client · EN", value: "“Can we schedule a discovery call?”" },
          ],
        },
        {
          index: "03",
          label: "Involves your team",
          title: "Business inbox and human handoff with context",
          body: "When an inquiry needs judgment, a person takes over and the assistant pauses until they choose to return it.",
          bullets: ["Shared inbox", "Handoff with history", "Human control"],
          panelTitle: "Business inbox · Project inquiry",
          panelItems: [
            { label: "Active rule", value: "Custom quotes escalate to a person" },
            { label: "Context", value: "Service, name and email captured" },
            { label: "Status", value: "Pending team follow-up" },
          ],
        },
      ],
    },
    demo: getDemoScenario("agency", "en"),
    howItWorks: {
      eyebrow: "Accompanied implementation",
      title: "We don't leave you alone configuring technology.",
      steps: [
        {
          number: "01.",
          title: "We get to know your agency",
          body: "We gather your services, scope, hours, policies and preferred ways to help clients.",
        },
        {
          number: "02.",
          title: "We configure and test",
          body: "We tailor Wasistant and review with you how it responds to your clients.",
        },
        {
          number: "03.",
          title: "Start serving",
          body: "Once ready, Wasistant starts handling conversations and supporting your team.",
        },
      ],
    },
    trust: {
      eyebrow: "Trust and operational control",
      title: "Your agency has rules. Wasistant respects them.",
      points: [
        "Responses use only the approved information about your services.",
        "The assistant does not invent prices, scope or commitments.",
        "Complex or uncertain requests go to your team.",
        "Configuration changes follow a review and publication process.",
      ],
      rulesTitle: "Active rules",
      rules: [
        {
          title: "Custom quotes",
          detail: "Records the request and alerts the team",
          tone: "accent",
        },
        {
          title: "Scope changes",
          detail: "Escalates to a person on the team",
          tone: "default",
        },
        {
          title: "Unapproved services",
          detail: "Does not promise what is not in the knowledge base",
          tone: "default",
        },
      ],
      exampleTitle: "Escalation example",
      exampleCustomer:
        "“Hi, I need a campaign for five locations — can you send a quote?”",
      exampleReply:
        "“I can record your request so our team reviews the scope and contacts you. Could you share your name and email?”",
    },
    faq: {
      eyebrow: "Common questions",
      title: "Frequently asked questions",
      intro:
        "What you need to know about WhatsApp Business, response control, requests and setup for your agency.",
      items: [
        {
          question: "Does Wasistant manage my CRM or projects?",
          answer:
            "No. Wasistant handles inquiries with your approved information, records requests and escalates conversations to your team. It does not manage a CRM or project board.",
        },
        {
          question: "Can I connect my current WhatsApp Business number?",
          answer:
            "Yes. We review your current number with you and guide you through connecting it correctly with WhatsApp Business and Meta.",
        },
        {
          question: "Does Wasistant confirm quotes or projects on its own?",
          answer:
            "No. It records the request with the details the client shares and hands it to your team so a person can review scope, timing and confirmation.",
        },
        {
          question: "What happens if it does not know an answer?",
          answer:
            "It does not invent data or prices. It says so clearly and escalates the conversation to a person on your team.",
        },
        {
          question: "Can I take over a conversation manually?",
          answer:
            "Yes. From the business inbox you can join any chat, reply directly and return it to the assistant when you are done.",
        },
        {
          question: "How does it handle Spanish and English?",
          answer:
            "It detects the language of each message automatically and can switch between Spanish and English within the same conversation while keeping context.",
        },
        {
          question: "How does Wasistant billing work?",
          answer:
            "It is one solution made up of an initial one-time implementation plus a monthly subscription for the ongoing service. Request pricing information from our team.",
        },
      ],
    },
    finalCta: {
      title: "Every inquiry deserves a good answer.",
      body: "Let Wasistant receive and organize your agency's inquiries while your team focuses on the work.",
      primaryLabel: "Request pricing information",
      secondaryLabel: "Meet Wasistant",
    },
    footer: {
      description:
        "Bilingual WhatsApp receptionist for agencies and service businesses.",
    },
  },
};
