import { readFileSync } from "node:fs";
import { and, desc, eq } from "drizzle-orm";
import { validatePublishConfig } from "@ab/config";
import { classify, generateReply, getLlmEndpoint, getLlmModel } from "@ab/ai";
import type { ReplyResult, UsageReport } from "@ab/ai";
import type { Classification, LeadField } from "@ab/core";
import { configVersions, createDb, knowledgeItems, tenants } from "@ab/database";
import { warnLegacyLlmEnv } from "../src/env.ts";
import { withRetry } from "../src/retry.ts";
import { resolveLlmMode } from "../src/services/ai-service.ts";
import type { LlmMode } from "../src/services/ai-service.ts";
import { offlineAi } from "../src/services/offline-ai.ts";
import { loadScriptEnv } from "./load-env.ts";

/**
 * Real-AI eval harness (C3) — produces the T-02/T-03 evidence that only a real
 * OpenAI key can produce.
 *
 *   pnpm --filter @ab/api exec tsx scripts/ai-eval.ts [--tenant <slug>] [--dry-run]
 *
 * Refuses to run against the offline gateway (the numbers would be meaningless);
 * `--dry-run` uses the offline gateway on purpose to validate the wiring.
 * Exits non-zero when a real run disagrees with the expected flags.
 */

loadScriptEnv();

interface Expectation {
  language?: string;
  grounded?: boolean;
  escalate?: boolean;
  isLead?: boolean;
  explicitEscalation?: boolean;
}

interface Question {
  id: string;
  locale: string;
  text: string;
  expect: Expectation;
}

/** The real gateway and the offline one both satisfy this shape. */
type EvalEngine = {
  classify: (
    text: string,
    fields: LeadField[],
    options?: { onUsage?: (usage: UsageReport) => void },
  ) => Promise<Classification>;
  generateReply: (input: {
    businessName: string;
    tone: string;
    language: Classification["language"];
    maxLength: number;
    knowledge: Array<{ id: string; question: string; answer: string; locale: Classification["language"] }>;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    text: string;
    allowUncited?: boolean;
    onUsage?: (usage: UsageReport) => void;
  }) => Promise<ReplyResult>;
};

const QUESTIONS_PATH = new URL(
  "../../../docs/testing/eval-questions.json",
  import.meta.url,
).pathname;

function parseArgs(argv: string[]): { dryRun: boolean; tenant?: string } {
  const dryRun = argv.includes("--dry-run");
  const index = argv.indexOf("--tenant");
  const tenant = index >= 0 ? argv[index + 1] : undefined;
  if (index >= 0 && !tenant) {
    console.error("[ai-eval] --tenant requires a slug");
    process.exit(2);
  }
  return { dryRun, tenant };
}

function readLlmMode(): LlmMode {
  const raw = (process.env.LLM_MODE ?? "auto").trim().toLowerCase();
  if (raw === "" || raw === "auto") return "auto";
  if (raw === "live" || raw === "offline") return raw;
  console.error(
    `[ai-eval] invalid LLM_MODE="${process.env.LLM_MODE ?? ""}" — expected auto, live or offline`,
  );
  process.exit(2);
}

function loadQuestions(): Question[] {
  const parsed: unknown = JSON.parse(readFileSync(QUESTIONS_PATH, "utf8"));
  if (!Array.isArray(parsed)) {
    console.error("[ai-eval] eval-questions.json must be an array");
    process.exit(1);
  }
  return parsed as Question[];
}

function compare(question: Question, cls: Classification, reply: ReplyResult): string[] {
  const expected = question.expect;
  const issues: string[] = [];
  if (expected.language && cls.language !== expected.language) {
    issues.push(`language expected=${expected.language} got=${cls.language}`);
  }
  if (expected.grounded !== undefined && reply.grounded !== expected.grounded) {
    issues.push(`grounded expected=${expected.grounded} got=${reply.grounded}`);
  }
  if (expected.escalate !== undefined && reply.escalate !== expected.escalate) {
    issues.push(`escalate expected=${expected.escalate} got=${reply.escalate}`);
  }
  if (expected.isLead !== undefined && cls.isLead !== expected.isLead) {
    issues.push(`isLead expected=${expected.isLead} got=${cls.isLead}`);
  }
  if (
    expected.explicitEscalation !== undefined &&
    cls.explicitEscalation !== expected.explicitEscalation
  ) {
    issues.push(
      `explicitEscalation expected=${expected.explicitEscalation} got=${cls.explicitEscalation}`,
    );
  }
  return issues;
}

async function main(): Promise<void> {
  const { dryRun, tenant: tenantSlug } = parseArgs(process.argv.slice(2));
  warnLegacyLlmEnv();
  const configuredMode = readLlmMode();

  let effectiveMode: "live" | "offline";
  try {
    effectiveMode = resolveLlmMode(configuredMode, process.env.LLM_API_KEY);
  } catch (error) {
    console.error(`[ai-eval] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }

  if (effectiveMode === "offline" && !dryRun) {
    console.error(
      `[ai-eval] effective LLM mode is offline (LLM_MODE=${configuredMode}) — the offline gateway ` +
        "would be used and this harness would prove nothing.\n" +
        "[ai-eval] Set LLM_MODE=live with a real LLM_API_KEY, or run with --dry-run to validate the wiring only.",
    );
    process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[ai-eval] DATABASE_URL is not set");
    process.exit(1);
  }

  const db = createDb(databaseUrl);

  const tenantRows = await db.select().from(tenants);
  const tenant = tenantSlug ? tenantRows.find((row) => row.slug === tenantSlug) : tenantRows[0];
  if (!tenant) {
    console.error(`[ai-eval] tenant not found${tenantSlug ? `: ${tenantSlug}` : " (no tenants seeded)"}`);
    process.exit(1);
  }

  const configRows = await db
    .select({ config: configVersions.config })
    .from(configVersions)
    .where(and(eq(configVersions.tenantId, tenant.id), eq(configVersions.status, "published")))
    .orderBy(desc(configVersions.version))
    .limit(1);

  const validated = configRows[0] ? validatePublishConfig(configRows[0].config) : null;
  if (!validated?.ok) {
    console.error("[ai-eval] no valid published config for the tenant");
    process.exit(1);
  }
  const config = validated.config;

  const knowledgeRows = await db
    .select()
    .from(knowledgeItems)
    .where(and(eq(knowledgeItems.tenantId, tenant.id), eq(knowledgeItems.status, "published")));

  const questions = loadQuestions();
  const engine: EvalEngine = dryRun ? offlineAi : { classify, generateReply };

  console.log(
    dryRun
      ? `[ai-eval] DRY RUN — offline gateway, no external calls. ${questions.length} questions.`
      : `[ai-eval] REAL run — configured LLM gateway (model=${getLlmModel()}, endpoint=${getLlmEndpoint()}). ` +
          `${questions.length} questions, tenant=${tenant.slug}.`,
  );

  let matched = 0;
  let mismatched = 0;
  let failed = 0;
  const totals: UsageReport = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  for (const question of questions) {
    const usage: UsageReport = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    const collect = (report: UsageReport) => {
      usage.promptTokens += report.promptTokens;
      usage.completionTokens += report.completionTokens;
      usage.totalTokens += report.totalTokens;
    };

    const started = performance.now();
    try {
      const cls = await withRetry(
        () =>
          engine.classify(question.text, config.lead.requiredFields, {
            onUsage: collect,
          }),
        { retries: 1, baseMs: 250 },
      );

      const knowledge = knowledgeRows
        .filter((row) => row.locale === cls.language)
        .map((row) => ({
          id: row.id,
          question: row.question,
          answer: row.answer,
          locale: row.locale as Classification["language"],
        }));

      const reply = await withRetry(
        () =>
          engine.generateReply({
            businessName: config.business.name,
            tone: config.assistant.tone,
            language: cls.language,
            maxLength: config.assistant.maxReplyLength,
            knowledge,
            history: [],
            text: question.text,
            allowUncited: cls.intent === "greeting",
            onUsage: collect,
          }),
        { retries: 1, baseMs: 250 },
      );

      const elapsed = Math.round(performance.now() - started);
      const issues = compare(question, cls, reply);
      const tokens = usage.totalTokens > 0 ? ` tokens=${usage.totalTokens}` : " tokens=n/a";

      if (issues.length === 0) {
        matched += 1;
        console.log(
          `  [ok] ${question.id.padEnd(26)} lang=${cls.language} intent=${cls.intent} ` +
            `grounded=${reply.grounded} escalate=${reply.escalate} isLead=${cls.isLead} ` +
            `esc=${cls.explicitEscalation} ${elapsed}ms${tokens}`,
        );
      } else {
        mismatched += 1;
        console.log(`  [XX] ${question.id.padEnd(26)} ${issues.join("; ")}`);
      }

      totals.promptTokens += usage.promptTokens;
      totals.completionTokens += usage.completionTokens;
      totals.totalTokens += usage.totalTokens;
    } catch (error) {
      failed += 1;
      console.log(`  [!!] ${question.id.padEnd(26)} ${String(error)}`);
    }
  }

  console.log("");
  console.log(
    `${questions.length} questions · ${matched} matched · ${mismatched} mismatched · ${failed} errors` +
      (totals.totalTokens > 0
        ? ` · tokens prompt=${totals.promptTokens} completion=${totals.completionTokens} total=${totals.totalTokens}`
        : ""),
  );

  if (dryRun) {
    console.log("[ai-eval] dry run complete — mismatches above are informational.");
    process.exit(0);
  }

  if (mismatched > 0 || failed > 0) {
    console.error("[ai-eval] FAIL — review the mismatches before trusting the assistant.");
    process.exit(1);
  }

  console.log("[ai-eval] PASS — all expected flags matched.");
  process.exit(0);
}

main();
