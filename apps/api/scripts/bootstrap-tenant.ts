import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { hashSync } from "bcryptjs";
import { validatePublishConfig } from "@ab/config";
import type { TenantConfig } from "@ab/config";
import {
  configVersions,
  createDb,
  knowledgeItems,
  tenantChannels,
  tenants,
  users,
} from "@ab/database";
import { writeAudit } from "../src/audit.ts";
import { loadScriptEnv } from "./load-env.ts";

/**
 * Production tenant bootstrap (C1) — the non-demo path to a real tenant.
 *
 *   pnpm --filter @ab/api exec tsx scripts/bootstrap-tenant.ts \
 *     --name "Playa Norte Charters" \
 *     --phone-number-id 17841401234567890 \
 *     --email owner@playanorte.mx \
 *     [--timezone America/Hermosillo] [--languages es,en] \
 *     [--handoff-url https://hooks.make.com/…] [--knowledge ./faq.json] [--slug playa-norte]
 *
 * Idempotent: if the phone_number_id or the owner email already exists it prints
 * an "already exists" report and exits 0 without writing anything.
 */

loadScriptEnv();

interface CliArgs {
  name: string;
  phoneNumberId: string;
  email: string;
  timezone: string;
  languages: string[];
  handoffUrl?: string;
  knowledgeFile?: string;
  slug?: string;
}

function usage(): never {
  console.error(
    [
      "usage: tsx scripts/bootstrap-tenant.ts --name <business> --phone-number-id <id> --email <owner>",
      "         [--timezone America/Hermosillo] [--languages es,en]",
      "         [--handoff-url <url>] [--knowledge <file.json>] [--slug <slug>]",
    ].join("\n"),
  );
  process.exit(2);
}

function parseArgs(argv: string[]): CliArgs {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key?.startsWith("--")) usage();
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) usage();
    flags.set(key.slice(2), value);
    i += 1;
  }

  const name = flags.get("name");
  const phoneNumberId = flags.get("phone-number-id");
  const email = flags.get("email");
  if (!name || !phoneNumberId || !email) usage();

  const languages = (flags.get("languages") ?? "es,en")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  for (const locale of languages) {
    if (locale !== "es" && locale !== "en") {
      console.error(`[bootstrap] unsupported language "${locale}" (expected es,en)`);
      process.exit(2);
    }
  }

  const handoffUrl = flags.get("handoff-url");
  if (handoffUrl) {
    try {
      new URL(handoffUrl);
    } catch {
      console.error(`[bootstrap] --handoff-url is not a valid URL: ${handoffUrl}`);
      process.exit(2);
    }
  }

  return {
    name,
    phoneNumberId,
    email,
    timezone: flags.get("timezone") ?? "America/Hermosillo",
    languages,
    handoffUrl,
    knowledgeFile: flags.get("knowledge"),
    slug: flags.get("slug"),
  };
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "tenant"
  );
}

function buildConfig(args: CliArgs): TenantConfig {
  const handoffEnabled = Boolean(args.handoffUrl);

  const handoff: TenantConfig["handoff"] = {
    enabled: handoffEnabled,
    businessHoursOnly: false,
  };
  if (args.handoffUrl) handoff.notifyWebhookUrl = args.handoffUrl;

  return {
    schemaVersion: 1,
    business: {
      name: args.name,
      timezone: args.timezone,
      languages: args.languages as TenantConfig["business"]["languages"],
      defaultLanguage: args.languages[0] as TenantConfig["business"]["defaultLanguage"],
    },
    assistant: {
      enabled: true,
      tone: "friendly",
      fallback: handoffEnabled ? "human_handoff" : "polite_decline",
      autoReplyEnabled: true,
      maxReplyLength: 900,
    },
    modules: {
      faq: true,
      leadCapture: true,
      humanHandoff: handoffEnabled,
      vacationRental: true,
      tours: false,
      restaurant: false,
    },
    lead: { requiredFields: ["name", "service", "date", "partySize"] },
    handoff,
    notifications: {},
  } as TenantConfig;
}

interface KnowledgeEntry {
  locale: string;
  category?: string;
  question: string;
  answer: string;
}

function loadKnowledge(path: string): KnowledgeEntry[] {
  if (!existsSync(path)) {
    console.error(`[bootstrap] knowledge file not found: ${path}`);
    process.exit(1);
  }

  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(parsed)) {
    console.error("[bootstrap] knowledge file must be a JSON array of FAQ entries");
    process.exit(1);
  }

  return parsed.map((entry, index) => {
    const item = entry as Partial<KnowledgeEntry>;
    if (
      (item.locale !== "es" && item.locale !== "en") ||
      typeof item.question !== "string" ||
      item.question.trim() === "" ||
      typeof item.answer !== "string" ||
      item.answer.trim() === ""
    ) {
      console.error(
        `[bootstrap] invalid knowledge entry #${index}: expected {locale:"es"|"en", question, answer}`,
      );
      process.exit(1);
    }
    return {
      locale: item.locale,
      category: item.category?.trim() || "general",
      question: item.question.trim(),
      answer: item.answer.trim(),
    };
  });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const db = createDb(url);
  const slug = args.slug ?? slugify(args.name);

  // --- idempotency: nothing is written when either anchor already exists ---
  const existingChannel = await db
    .select({ phoneNumberId: tenantChannels.phoneNumberId })
    .from(tenantChannels)
    .where(eq(tenantChannels.phoneNumberId, args.phoneNumberId))
    .limit(1);

  const existingUser = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.email, args.email))
    .limit(1);

  if (existingChannel.length > 0 || existingUser.length > 0) {
    console.log("[bootstrap] already exists — nothing created.");
    if (existingChannel.length > 0) {
      console.log(`  channel: phone_number_id=${args.phoneNumberId}`);
    }
    if (existingUser.length > 0) {
      console.log(`  owner:   email=${args.email}`);
    }
    console.log("[bootstrap] re-run with different values if you meant a new tenant.");
    process.exit(0);
  }

  // --- tenant -----------------------------------------------------------
  const [tenant] = await db
    .insert(tenants)
    .values({ name: args.name, slug, defaultTimezone: args.timezone })
    .returning();
  if (!tenant) throw new Error("tenant insert failed");

  await db.insert(tenantChannels).values({
    tenantId: tenant.id,
    phoneNumberId: args.phoneNumberId,
    displayName: args.name,
    accessTokenRef: "env:WHATSAPP_ACCESS_TOKEN",
  });

  // --- owner: generated password, printed once, forced change on login ---
  const generatedPassword = randomBytes(12).toString("base64url");
  const [owner] = await db
    .insert(users)
    .values({
      tenantId: tenant.id,
      email: args.email,
      passwordHash: hashSync(generatedPassword, 10),
      fullName: args.name,
      role: "owner",
      mustChangePassword: true,
    })
    .returning();
  if (!owner) throw new Error("owner insert failed");

  // --- published config (validated before it can be stored) ---------------
  const config = buildConfig(args);
  const validated = validatePublishConfig(config);
  if (!validated.ok) {
    const detail = validated.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ");
    throw new Error(`generated config is not publishable — ${detail}`);
  }

  await db.insert(configVersions).values({
    tenantId: tenant.id,
    version: 1,
    status: "published",
    config: validated.config,
    publishedAt: new Date(),
  });

  // --- optional bilingual knowledge -------------------------------------
  let knowledgeCount = 0;
  if (args.knowledgeFile) {
    for (const entry of loadKnowledge(args.knowledgeFile)) {
      await db.insert(knowledgeItems).values({
        tenantId: tenant.id,
        locale: entry.locale,
        category: entry.category ?? "general",
        question: entry.question,
        answer: entry.answer,
        status: "published",
      });
      knowledgeCount += 1;
    }
  }

  await writeAudit(db, {
    tenantId: tenant.id,
    actorUserId: owner.id,
    action: "tenant.bootstrap",
    entityType: "tenant",
    entityId: tenant.id,
    actor: args.email,
    details: {
      slug,
      phoneNumberId: args.phoneNumberId,
      languages: args.languages,
      knowledgeItems: knowledgeCount,
      handoffConfigured: Boolean(args.handoffUrl),
    },
  });

  console.log("[bootstrap] tenant created");
  console.log(`  tenant:  ${tenant.id} (${args.name}, slug=${slug})`);
  console.log(`  channel: phone_number_id=${args.phoneNumberId}`);
  console.log(`  owner:   ${args.email}  role=owner  must_change_password=true`);
  console.log(`  config:  published version 1 (validated)`);
  console.log(`  knowledge: ${knowledgeCount} items`);
  console.log("");
  console.log("  OWNER PASSWORD (shown once — give it to the operator now):");
  console.log(`    ${generatedPassword}`);
  console.log("");
  console.log("  The owner must change this password at first login.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("[bootstrap] failed:", error);
    process.exit(1);
  });
