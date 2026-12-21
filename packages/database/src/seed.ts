import * as bcrypt from "bcryptjs";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { eq } from "drizzle-orm";
import { validatePublishConfig } from "@ab/config";
import { createDb } from "./client.ts";
import { buildSeedConfig } from "./seed-config.ts";
import {
  configVersions,
  knowledgeItems,
  modules,
  tenantChannels,
  tenantModules,
  tenants,
  users,
} from "./schema.ts";

loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

const TENANT_SLUG = "casa-pelicano-demo";
const OWNER_EMAIL = "owner@demo.local";
const OWNER_PASSWORD = "demo1234!";

const MODULE_CATALOGUE = [
  {
    key: "faq",
    name: "Preguntas frecuentes",
    description: "Responde desde la base de conocimiento aprobada",
  },
  {
    key: "lead_capture",
    name: "Captura de clientes",
    description: "Guarda los datos que el cliente comparte",
  },
  {
    key: "human_handoff",
    name: "Traspaso a una persona",
    description: "Transfiere la conversación al equipo",
  },
  {
    key: "vacation_rental",
    name: "Renta vacacional",
    description: "Check-in, servicios y políticas del inmueble",
  },
] as const;

interface KnowledgeSeed {
  locale: "es" | "en";
  category: string;
  question: string;
  answer: string;
}

const KNOWLEDGE: KnowledgeSeed[] = [
  {
    locale: "es",
    category: "Check-in",
    question: "¿A qué hora es el check-in?",
    answer:
      "El check-in es a partir de las 15:00. Si llegas antes, con gusto guardamos tus maletas.",
  },
  {
    locale: "es",
    category: "Check-out",
    question: "¿A qué hora es el check-out?",
    answer: "El check-out es a las 11:00. Puedes dejar las maletas en recepción si lo necesitas.",
  },
  {
    locale: "es",
    category: "Servicios",
    question: "¿Hay Wi-Fi?",
    answer: "Sí, hay Wi-Fi gratis en toda la casa. La contraseña está en la guía de bienvenida.",
  },
  {
    locale: "es",
    category: "Servicios",
    question: "¿Se aceptan mascotas?",
    answer: "No se aceptan mascotas para mantener la casa en buen estado para todos los huéspedes.",
  },
  {
    locale: "es",
    category: "Servicios",
    question: "¿Hay estacionamiento?",
    answer: "Sí, hay estacionamiento gratuito para dos autos en el patio de la casa.",
  },
  {
    locale: "es",
    category: "Ubicación",
    question: "¿Qué tan lejos está la playa?",
    answer: "La playa está a dos minutos caminando desde la puerta de la casa.",
  },
  {
    locale: "es",
    category: "Políticas",
    question: "¿Cuál es la política de cancelación?",
    answer:
      "La cancelación es gratuita hasta 7 días antes del check-in. Después de esa fecha se retiene el 50% de la estancia.",
  },
  {
    locale: "en",
    category: "Check-in",
    question: "What time is check-in?",
    answer:
      "Check-in is from 3:00 pm. If you arrive earlier, we are happy to store your luggage.",
  },
  {
    locale: "en",
    category: "Check-out",
    question: "What time is check-out?",
    answer: "Check-out is at 11:00 am. You can leave your luggage at the front desk if you need.",
  },
  {
    locale: "en",
    category: "Services",
    question: "Is there Wi-Fi?",
    answer: "Yes, there is free Wi-Fi throughout the house. The password is in the welcome guide.",
  },
  {
    locale: "en",
    category: "Services",
    question: "Do you accept pets?",
    answer: "We do not accept pets, to keep the house in good condition for every guest.",
  },
  {
    locale: "en",
    category: "Services",
    question: "Is there parking?",
    answer: "Yes, there is free parking for two cars in the yard of the house.",
  },
  {
    locale: "en",
    category: "Location",
    question: "How far is the beach?",
    answer: "The beach is a two-minute walk from the front door.",
  },
  {
    locale: "en",
    category: "Policies",
    question: "What is the cancellation policy?",
    answer:
      "Cancellation is free up to 7 days before check-in. After that date 50% of the stay is charged.",
  },
];

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  // L4: the demo tenant and demo password are development-only.
  if ((process.env.SEED_ENV ?? "development") === "production") {
    console.error(
      "[seed] SEED_ENV=production — refusing to create the demo tenant or demo password. " +
        "Create your tenant through the API instead.",
    );
    process.exit(1);
  }

  const db = createDb(url);

  // --- tenant -----------------------------------------------------------
  const tenantRows = await db.select().from(tenants).where(eq(tenants.slug, TENANT_SLUG));
  let tenant = tenantRows[0];
  if (!tenant) {
    const inserted = await db
      .insert(tenants)
      .values({ name: "Casa Pelícano (Demo)", slug: TENANT_SLUG })
      .returning();
    tenant = inserted[0];
  }
  if (!tenant) throw new Error("Could not create the demo tenant");

  // --- channel ----------------------------------------------------------
  const phoneNumberId = process.env.SEED_WA_PHONE_NUMBER_ID?.trim();
  if (!phoneNumberId) {
    console.warn("[seed] SEED_WA_PHONE_NUMBER_ID is not set — skipping the WhatsApp channel");
  } else {
    const channelRows = await db
      .select()
      .from(tenantChannels)
      .where(eq(tenantChannels.phoneNumberId, phoneNumberId));
    if (channelRows.length === 0) {
      await db.insert(tenantChannels).values({
        tenantId: tenant.id,
        phoneNumberId,
        displayName: "Casa Pelícano",
        accessTokenRef: "env:WHATSAPP_ACCESS_TOKEN",
      });
    }
  }

  // --- modules ----------------------------------------------------------
  const catalogueRows = await db.select().from(modules);
  const byKey = new Map(catalogueRows.map((row) => [row.key, row] as const));

  for (const entry of MODULE_CATALOGUE) {
    if (!byKey.has(entry.key)) {
      const inserted = await db.insert(modules).values({ ...entry }).returning();
      const row = inserted[0];
      if (row) byKey.set(entry.key, row);
    }
  }

  const linkRows = await db.select().from(tenantModules).where(eq(tenantModules.tenantId, tenant.id));
  const linked = new Set(linkRows.map((row) => row.moduleId));
  let linkedCount = 0;
  for (const entry of MODULE_CATALOGUE) {
    const row = byKey.get(entry.key);
    if (row && !linked.has(row.id)) {
      await db.insert(tenantModules).values({
        tenantId: tenant.id,
        moduleId: row.id,
        enabled: true,
      });
      linkedCount += 1;
    }
  }

  // --- published config v1 ---------------------------------------------
  const configRows = await db
    .select({ id: configVersions.id })
    .from(configVersions)
    .where(eq(configVersions.tenantId, tenant.id));

  if (configRows.length === 0) {
    const { config, warnings } = buildSeedConfig({
      handoffWebhookUrl: process.env.MAKE_HANDOFF_WEBHOOK_URL,
    });
    for (const warning of warnings) console.warn(`[seed] ${warning}`);

    const validated = validatePublishConfig(config);
    if (!validated.ok) {
      const detail = validated.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ");
      throw new Error(`Seed config failed validation — ${detail}`);
    }

    await db.insert(configVersions).values({
      tenantId: tenant.id,
      version: 1,
      status: "published",
      config: validated.config,
      publishedAt: new Date(),
    });
    console.log("[seed] config: published version 1");
  } else {
    console.log("[seed] config: already present, left untouched");
  }

  // --- knowledge --------------------------------------------------------
  const existingItems = await db
    .select({ locale: knowledgeItems.locale, question: knowledgeItems.question })
    .from(knowledgeItems)
    .where(eq(knowledgeItems.tenantId, tenant.id));
  const existingKeys = new Set(existingItems.map((row) => `${row.locale}|${row.question}`));

  let createdItems = 0;
  for (const item of KNOWLEDGE) {
    const key = `${item.locale}|${item.question}`;
    if (existingKeys.has(key)) continue;
    await db.insert(knowledgeItems).values({
      tenantId: tenant.id,
      locale: item.locale,
      category: item.category,
      question: item.question,
      answer: item.answer,
      status: "published",
    });
    createdItems += 1;
  }

  const itemRows = await db
    .select({ id: knowledgeItems.id })
    .from(knowledgeItems)
    .where(eq(knowledgeItems.tenantId, tenant.id));

  // --- owner ------------------------------------------------------------
  const userRows = await db.select().from(users).where(eq(users.email, OWNER_EMAIL));
  if (userRows.length === 0) {
    await db.insert(users).values({
      tenantId: tenant.id,
      email: OWNER_EMAIL,
      passwordHash: bcrypt.hashSync(OWNER_PASSWORD, 10),
      fullName: "Rosa María Valdés",
      role: "owner",
      // B5: the demo credential is gated until the operator changes it.
      mustChangePassword: true,
    });
  }

  console.log(`[seed] tenant: ${tenant.id} (${tenant.name})`);
  console.log(`[seed] modules: ${MODULE_CATALOGUE.length} catalogue rows, ${linkedCount} linked`);
  console.log(`[seed] knowledge: ${itemRows.length} items (${createdItems} created)`);
  console.log(`[seed] user: ${OWNER_EMAIL} (role=owner)`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("[seed] failed:", error);
    process.exit(1);
  });
