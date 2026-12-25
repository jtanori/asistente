import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

let dotenvLoaded = false;

function loadDotEnv(): void {
  if (dotenvLoaded) return;
  dotenvLoaded = true;
  const path = fileURLToPath(new URL("../../../.env", import.meta.url));
  try {
    if (typeof process.loadEnvFile === "function") {
      process.loadEnvFile(path);
      return;
    }
    // Runtimes before Node 21.7 have no process.loadEnvFile — minimal fallback parser.
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!match || match[1] === undefined) continue;
      if (process.env[match[1]] !== undefined) continue;
      process.env[match[1]] = (match[2] ?? "").replace(/^["']|["']$/g, "");
    }
  } catch {
    // No .env file: rely on the process environment.
  }
}

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  META_APP_SECRET: z.string().min(1, "META_APP_SECRET is required to verify webhooks"),
  META_VERIFY_TOKEN: z.string().min(1, "META_VERIFY_TOKEN is required for the handshake"),
  WHATSAPP_ACCESS_TOKEN: z.string().min(1),
  WHATSAPP_API_VERSION: z.string().min(1).default("v21.0"),
  WHATSAPP_TYPING_INDICATOR_ENABLED: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.enum(["true", "false"]).default("false"),
  ).transform((value) => value === "true"),
  SEED_WA_PHONE_NUMBER_ID: z.string().optional().default(""),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_MODEL: z.string().min(1).default("gpt-4o-mini"),
  LLM_ENDPOINT: z
    .string()
    .url("LLM_ENDPOINT must be a valid URL")
    .or(z.literal(""))
    .optional()
    .default("https://api.openai.com/v1")
    .transform((value) => value || "https://api.openai.com/v1"),
  LLM_MODE: z.enum(["auto", "live", "offline"]).default("auto"),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  LLM_CAPACITY_MAX_CONCURRENT: z.coerce.number().int().positive().default(8),
  LLM_CAPACITY_RESERVED_LIVE_SLOTS: z.coerce.number().int().min(0).default(2),
  PREVIEW_LLM_MAX_CONCURRENT: z.coerce.number().int().positive().default(2),
  PREVIEW_LLM_MAX_PER_MINUTE: z.coerce.number().int().positive().default(60),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  MAKE_WEBHOOK_SIGNING_SECRET: z
    .string()
    .min(16, "MAKE_WEBHOOK_SIGNING_SECRET must be at least 16 characters"),
  MAKE_HANDOFF_WEBHOOK_URL: z
    .string()
    .url()
    .optional()
    .or(z.literal("")),
  API_PORT: z.coerce.number().int().positive().default(3001),
  API_BASE_URL: z.string().url().default("http://localhost:3001"),
  DASHBOARD_URL: z.string().url().default("http://localhost:3000"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Secret-manager injection (B5): `SOME_TOKEN_FILE=/path` reads the file and
 * exposes its contents as `SOME_TOKEN`. Lets infrastructure keep real secrets
 * out of the environment and out of the repository.
 */
function applyFileEnv(): void {
  for (const key of Object.keys(process.env)) {
    if (!key.endsWith("_FILE")) continue;
    const path = process.env[key];
    if (!path) continue;
    try {
      process.env[key.slice(0, -"_FILE".length)] = readFileSync(path, "utf8").trim();
    } catch (error) {
      throw new Error(`${key}: cannot read secret file "${path}"`);
    }
  }
}

/** Known placeholder shapes that must never reach production (B5). */
const PLACEHOLDER_PATTERN = /^(dev-|placeholder-|replace-me|changeme|choose-a-random|sk-dev-)/i;

/** True for a non-empty value that looks like a placeholder, not a real secret. */
export function isPlaceholderSecret(value: string | undefined): boolean {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 && PLACEHOLDER_PATTERN.test(trimmed);
}

/** True when the LLM key is empty or placeholder-shaped (offline under `LLM_MODE=auto`). */
export function isOfflineLlmKey(apiKey: string | undefined): boolean {
  const key = (apiKey ?? "").trim();
  return key.length === 0 || isPlaceholderSecret(key);
}

const LEGACY_LLM_KEYS = ["OPENAI_API_KEY", "OPENAI_MODEL"] as const;

/** Legacy variables are warn-and-ignore: they are never read as configuration. */
export function warnLegacyLlmEnv(): void {
  const legacy = LEGACY_LLM_KEYS.filter((key) => (process.env[key] ?? "").trim().length > 0);
  if (legacy.length > 0) {
    console.warn(
      `[env] Ignoring legacy ${legacy.join(", ")} — configure LLM_API_KEY, LLM_MODEL, ` +
        "LLM_ENDPOINT and LLM_MODE instead.",
    );
  }
}

const SENSITIVE_KEYS = [
  "META_APP_SECRET",
  "META_VERIFY_TOKEN",
  "WHATSAPP_ACCESS_TOKEN",
  "JWT_SECRET",
  "MAKE_WEBHOOK_SIGNING_SECRET",
  "LLM_API_KEY",
] as const;

function assertNoPlaceholders(): void {
  if (process.env.NODE_ENV !== "production") return;

  const offenders = SENSITIVE_KEYS.filter((key) => isPlaceholderSecret(process.env[key]));

  if (offenders.length > 0) {
    throw new Error(
      `Refusing to start in production: placeholder values for ${offenders.join(", ")}. ` +
        "Generate real secrets before deploying.",
    );
  }
}

/** Loads .env (once) and validates. Throws on the first invalid value. */
export function loadEnv(options: { loadDotEnv?: boolean } = {}): Env {
  if (options.loadDotEnv !== false) loadDotEnv();
  applyFileEnv();
  warnLegacyLlmEnv();

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment:\n${details}`);
  }

  assertNoPlaceholders();

  const env = parsed.data;
  if (env.LLM_CAPACITY_RESERVED_LIVE_SLOTS >= env.LLM_CAPACITY_MAX_CONCURRENT) {
    throw new Error(
      "Invalid environment:\n  LLM_CAPACITY_RESERVED_LIVE_SLOTS: must be less than LLM_CAPACITY_MAX_CONCURRENT",
    );
  }
  if (env.LLM_MODE === "live" && isOfflineLlmKey(env.LLM_API_KEY)) {
    throw new Error(
      "LLM_MODE=live requires a real LLM_API_KEY (empty or placeholder-shaped keys are not allowed).",
    );
  }
  return { ...env, MAKE_HANDOFF_WEBHOOK_URL: env.MAKE_HANDOFF_WEBHOOK_URL || undefined };
}
