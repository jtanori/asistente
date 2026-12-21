# Aviso de privacidad / Privacy notice

> **DRAFT — requiere revisión legal antes de publicarlo.**
> **DRAFT — requires legal review before publishing.**

## Español

**Aviso de privacidad — Asistente Bilingüe (Casa Pelícano)**

Cuando nos escribes por WhatsApp tratamos los siguientes datos personales:
tu número de teléfono, tu nombre (si lo compartes) y el contenido de tus
mensajes.

**Para qué:** responder tus consultas sobre servicios, precios y disponibilidad,
y preparar una cotización si la pides.

**Dónde se guardan:** en la base de datos del negocio (PostgreSQL), con acceso
limitado a las personas que operan el negocio.

**Cuánto tiempo:** los mensajes se conservan durante el periodo indicado en la
configuración del negocio (por defecto 90 días) y luego se eliminan
automáticamente. Puedes pedir la eliminación total de tus datos y recibir una
copia escribiendo al negocio.

**Con quién se comparte:** únicamente con el proveedor de mensajería (WhatsApp)
y con el proveedor que genera las respuestas. No se comparten con terceros con
fines publicitarios.

**Tus derechos:** acceso, rectificación, cancelación y oposición (LFPDPPP).
Solicítalos al negocio a este mismo número.

---

## English

**Privacy notice — Asistente Bilingüe (Casa Pelícano)**

When you message us on WhatsApp we process: your phone number, your name (if you
share it) and the content of your messages.

**Why:** to answer your questions about services, prices and availability, and to
prepare a quote if you ask for one.

**Where it is stored:** in the business database (PostgreSQL), accessible only to
the people who operate the business.

**How long:** messages are kept for the period configured by the business
(default 90 days) and then deleted automatically. You can request full deletion
of your data and a copy by contacting the business.

**Who it is shared with:** only the messaging provider (WhatsApp) and the
provider that generates the replies. No sharing with third parties for
advertising.

**Your rights:** access, rectification, cancellation and objection under Mexican
law (LFPDPPP). Request them from the business at this same number.

---

## Disclosure line for the first automated reply

Added to `HANDOFF_NOTICE` in `apps/api/src/copy.ts` (flagged choice: extending
the existing notice rather than sending a second first-contact message, so the
pipeline behaviour and message count stay unchanged):

> "Estás hablando con un asistente automático. Puedo conectarte con una persona
> cuando lo necesites."
>
> "You're talking to an automated assistant. I can connect you with a person
> whenever you need."

Operator TODO: legal review of both texts before the pilot.
