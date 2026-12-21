import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  conversations,
  knowledge,
  leads,
  messages,
  settings,
  tenants,
  users,
} from "@/db/schema";
import { hashPassword } from "@/lib/password";

const globalStore = globalThis as typeof globalThis & { __asistenteSeed?: Promise<void> };

export function ensureSeeded(): Promise<void> {
  if (!globalStore.__asistenteSeed) {
    globalStore.__asistenteSeed = seed().catch((error) => {
      globalStore.__asistenteSeed = undefined;
      throw error;
    });
  }
  return globalStore.__asistenteSeed;
}

const MINUTE = 60_000;

async function seed(): Promise<void> {
  const existing = await db.select({ n: sql<number>`count(*)::int` }).from(tenants);
  if (existing[0].n > 0) return;

  const now = Date.now();
  const ago = (minutes: number) => new Date(now - minutes * MINUTE);

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(8814213)`);
    const again = await tx.select({ n: sql<number>`count(*)::int` }).from(tenants);
    if (again[0].n > 0) return;

    const tenantId = "tnt-casa-pelicano";
    await tx.insert(tenants).values({
      id: tenantId,
      slug: "casa-pelicano",
      name: "Casa Pelícano",
      whatsapp: "+52 638 100 2233",
      language: "es",
    });

    await tx.insert(users).values({
      id: "usr-gerente",
      tenantId,
      username: "gerente",
      passwordHash: hashPassword("playa1234"),
      fullName: "Rosa María Valdés",
      role: "admin",
    });

    // --- Conversaciones -----------------------------------------------------
    type SeedMessage = { sender: string; body: string; at: Date; status?: string };
    type SeedConversation = {
      id: string;
      name: string;
      phone: string;
      status: string;
      items: SeedMessage[];
    };

    const conversationSeeds: SeedConversation[] = [
      {
        id: "cv-001",
        name: "María Fernanda López",
        phone: "+52 638 112 4471",
        status: "persona",
        items: [
          {
            sender: "cliente",
            body: "Hola, buenas tardes. Quisiera reservar la casa del 12 al 15 de marzo, somos 4 personas.",
            at: ago(214),
          },
          {
            sender: "asistente",
            body: "Gracias por escribir a Casa Pelícano. La casa está disponible del 12 al 15 de marzo para 4 personas. El total de la estancia es de 6,400 pesos con limpieza incluida.",
            at: ago(213),
          },
          {
            sender: "cliente",
            body: "Perfecto. ¿El pago es anticipado?",
            at: ago(96),
          },
          {
            sender: "personal",
            body: "Sí, se aparta con el 30% y el resto al llegar. Te paso los datos de la cuenta.",
            at: ago(94),
          },
        ],
      },
      {
        id: "cv-002",
        name: "Robert Miller",
        phone: "+1 520 555 0148",
        status: "asistente",
        items: [
          {
            sender: "cliente",
            body: "Hi, do you have availability for two nights next weekend? We are 2 adults.",
            at: ago(182),
          },
          {
            sender: "asistente",
            body: "Hello, thanks for writing to Casa Pelícano. We have availability next weekend for two adults. Tell me the dates and I will confirm right away.",
            at: ago(181),
          },
          {
            sender: "cliente",
            body: "Great. Is the airport transfer included?",
            at: ago(37),
          },
          {
            sender: "asistente",
            body: "The airport transfer is not included. It costs 450 MXN each way and can be added to your reservation.",
            at: ago(36),
          },
        ],
      },
      {
        id: "cv-003",
        name: "Carlos Beltrán",
        phone: "+52 638 205 9910",
        status: "espera",
        items: [
          {
            sender: "cliente",
            body: "Buenas noches, ¿puedo hacer un tour de kayak al amanecer desde el muelle?",
            at: ago(58),
          },
        ],
      },
      {
        id: "cv-004",
        name: "Ana Sofía Ruiz",
        phone: "+52 638 774 1120",
        status: "asistente",
        items: [
          {
            sender: "cliente",
            body: "Hola, ¿cuánto cuesta la casa por semana en abril?",
            at: ago(146),
          },
          {
            sender: "asistente",
            body: "Hola, en abril la casa se renta por semana a 24,800 pesos con limpieza incluida.",
            at: ago(145),
          },
        ],
      },
      {
        id: "cv-005",
        name: "Javier Domínguez",
        phone: "+52 638 660 3388",
        status: "persona",
        items: [
          {
            sender: "cliente",
            body: "Buenas, mi vuelo llega a las 21:40, ¿hay recepción a esa hora?",
            at: ago(63),
          },
          {
            sender: "personal",
            body: "Sí, te esperamos. Escríbeme cuando estés en el aeropuerto y te paso las indicaciones.",
            at: ago(61),
          },
        ],
      },
      {
        id: "cv-006",
        name: "Elena Cortés",
        phone: "+52 638 149 7755",
        status: "asistente",
        items: [
          {
            sender: "cliente",
            body: "¿Qué incluye el chárter de pesca de medio día?",
            at: ago(24),
          },
          {
            sender: "asistente",
            body: "El chárter de medio día incluye equipo, cebo, hielo y licencia para cuatro pescadores. Sale del muelle a las 7:00.",
            at: ago(23),
          },
        ],
      },
      {
        id: "cv-007",
        name: "Luis Alberto Mota",
        phone: "+52 638 302 6614",
        status: "espera",
        items: [
          {
            sender: "cliente",
            body: "¿Tienen cuna para bebé disponible?",
            at: ago(41),
          },
          {
            sender: "asistente",
            body: "Sí, tenemos cuna sin costo adicional. Solo avísanos con anticipación para dejarla lista en la habitación.",
            at: ago(40),
            status: "fallido",
          },
        ],
      },
    ];

    for (const seed of conversationSeeds) {
      const last = seed.items[seed.items.length - 1];
      await tx.insert(conversations).values({
        id: seed.id,
        tenantId,
        customerName: seed.name,
        phone: seed.phone,
        status: seed.status,
        lastMessageAt: last.at,
        lastMessagePreview: last.body,
        createdAt: seed.items[0].at,
      });
      for (const item of seed.items) {
        await tx.insert(messages).values({
          id: `msg-${seed.id}-${Math.random().toString(36).slice(2, 8)}`,
          conversationId: seed.id,
          sender: item.sender,
          body: item.body,
          status: item.status ?? "enviado",
          createdAt: item.at,
        });
      }
    }

    // --- Clientes -----------------------------------------------------------
    const leadSeeds = [
      {
        id: "ld-001",
        name: "Patricia Salazar",
        phone: "+52 638 555 1210",
        status: "calificado",
        payload: {
          destino: "Casa Pelícano",
          fechas: "12–15 mar",
          personas: "4",
          servicios: "Casa con vista al mar",
        },
      },
      {
        id: "ld-002",
        name: "Brian Keating",
        phone: "+1 602 555 0119",
        status: "contactado",
        payload: {
          destino: "Chárter de pesca",
          fechas: "22 abr",
          personas: "3",
          servicios: "Pesca deportiva",
        },
      },
      {
        id: "ld-003",
        name: "Rodrigo Nieto",
        phone: "+52 638 447 8890",
        status: "nuevo",
        payload: {
          destino: "Casa Pelícano",
          fechas: "5–9 may",
          personas: "6",
          servicios: "Casa con vista al mar, Transporte del aeropuerto",
        },
      },
      {
        id: "ld-004",
        name: "Mónica Vega",
        phone: "+52 638 991 2245",
        status: "convertido",
        payload: {
          destino: "Casa Pelícano",
          fechas: "30 dic–2 ene",
          personas: "8",
          servicios: "Casa con vista al mar",
        },
      },
      {
        id: "ld-005",
        name: "Héctor Ibarra",
        phone: "+52 638 118 3320",
        status: "nuevo",
        payload: {
          destino: "Chárter de pesca",
          fechas: "14 jun",
          personas: "2",
          servicios: "Pesca deportiva",
        },
      },
      {
        id: "ld-006",
        name: "Denise Whitmore",
        phone: "+1 480 555 0173",
        status: "perdido",
        payload: {
          destino: "Casa Pelícano",
          fechas: "3–7 feb",
          personas: "5",
          servicios: "Casa con vista al mar",
        },
      },
    ];

    for (const lead of leadSeeds) {
      await tx.insert(leads).values({ ...lead, tenantId, createdAt: ago(2880) });
    }

    // --- Preguntas frecuentes ---------------------------------------------
    const knowledgeSeeds: Array<{
      category: string;
      language: string;
      question: string;
      answer: string;
    }> = [
      {
        category: "Reservas",
        language: "es",
        question: "¿Tienen disponibilidad para este fin de semana?",
        answer:
          "Sí, tenemos disponibilidad. Dime fechas y número de personas y te confirmo en el momento.",
      },
      {
        category: "Precios",
        language: "es",
        question: "¿Cuánto cuesta la casa por noche?",
        answer:
          "La casa cuesta 2,100 pesos por noche con limpieza incluida, hasta 6 personas.",
      },
      {
        category: "Precios",
        language: "es",
        question: "¿Cuánto cuesta la casa por semana en abril?",
        answer: "En abril la casa se renta por semana a 24,800 pesos con limpieza incluida.",
      },
      {
        category: "Pesca",
        language: "es",
        question: "¿Qué incluye el chárter de pesca?",
        answer:
          "El chárter incluye equipo, cebo, hielo y licencia para cuatro pescadores, con salida del muelle a las 7:00.",
      },
      {
        category: "Pesca",
        language: "es",
        question: "¿Cuánto cuesta el chárter de pesca?",
        answer:
          "El chárter de medio día cuesta 8,500 pesos para hasta cuatro personas. El de día completo es 14,000 pesos.",
      },
      {
        category: "Ubicación",
        language: "es",
        question: "¿Dónde están ubicados?",
        answer:
          "Estamos en el malecón de Puerto Peñasco, a cinco minutos del centro y a veinte del aeropuerto.",
      },
      {
        category: "Check-in",
        language: "es",
        question: "¿A qué hora es el check-in?",
        answer: "El check-in es a partir de las 16:00 y el check-out es a las 12:00.",
      },
      {
        category: "Transporte",
        language: "es",
        question: "¿Tienen transporte del aeropuerto?",
        answer:
          "Sí, el transporte del aeropuerto cuesta 450 pesos por trayecto y se aparta junto con la reserva.",
      },
      {
        category: "Reservas",
        language: "en",
        question: "Do you have availability next weekend?",
        answer:
          "Yes, we have availability next weekend. Tell me the dates and the number of people and I will confirm right away.",
      },
      {
        category: "Precios",
        language: "en",
        question: "How much does the house cost per night?",
        answer: "The house costs 2,100 MXN per night, cleaning included, up to 6 guests.",
      },
      {
        category: "Transporte",
        language: "en",
        question: "Is the airport transfer included?",
        answer:
          "The airport transfer is not included. It costs 450 MXN each way and can be added to your reservation.",
      },
    ];

    for (const item of knowledgeSeeds) {
      await tx.insert(knowledge).values({
        id: `kn-${Math.random().toString(36).slice(2, 10)}`,
        tenantId,
        ...item,
        createdAt: ago(5760),
        updatedAt: ago(5760),
      });
    }

    // --- Configuración ------------------------------------------------------
    const publishedConfig = {
      horario: "9:00 a 18:00",
      idioma: "es",
      servicios: ["Casa con vista al mar", "Chárter de pesca de medio día", "Transporte del aeropuerto"],
      saludo: "Gracias por escribir a Casa Pelícano. ¿En qué te puedo ayudar?",
    };

    const checklist = {
      responder: true,
      fechas: true,
      contacto: true,
      cliente: true,
      transferir: true,
      confirmacion: false,
    };

    await tx.insert(settings).values({
      id: "cfg-casa-pelicano",
      tenantId,
      draft: { checklist, config: publishedConfig },
      published: { checklist, config: publishedConfig },
      draftSavedAt: ago(1440),
      publishedAt: ago(1440),
      updatedAt: ago(1440),
    });
  });
}
