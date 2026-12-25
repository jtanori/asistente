import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MESSAGES_DIR = new URL("../apps/dashboard/lib/i18n/messages/", import.meta.url);
const LOCALES = ["es", "en"];

function loadLocale(locale) {
  const path = new URL(`${locale}.json`, MESSAGES_DIR);
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("root must be a JSON object");
    }
    return parsed;
  } catch (error) {
    console.error(`i18n: failed to read ${locale}.json: ${error.message}`);
    process.exit(1);
  }
}

function placeholders(value) {
  return new Set(
    [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]),
  );
}

const dictionaries = Object.fromEntries(
  LOCALES.map((locale) => [locale, loadLocale(locale)]),
);
const errors = [];
const baseKeys = Object.keys(dictionaries.es).sort();
const baseSet = new Set(baseKeys);

for (const locale of LOCALES.slice(1)) {
  const keys = Object.keys(dictionaries[locale]).sort();
  const keySet = new Set(keys);
  const missing = baseKeys.filter((key) => !keySet.has(key));
  const extra = keys.filter((key) => !baseSet.has(key));
  if (missing.length > 0) errors.push(`${locale}: missing keys: ${missing.join(", ")}`);
  if (extra.length > 0) errors.push(`${locale}: extra keys: ${extra.join(", ")}`);
}

for (const locale of LOCALES) {
  const dictionary = dictionaries[locale];
  for (const [key, value] of Object.entries(dictionary)) {
    if (typeof value !== "string" || value.trim().length === 0) {
      errors.push(`${locale}.${key}: value must be a non-empty string`);
      continue;
    }
    const esValue = dictionaries.es[key];
    if (locale !== "es" && typeof esValue === "string") {
      const expected = [...placeholders(esValue)].sort().join(",");
      const actual = [...placeholders(value)].sort().join(",");
      if (expected !== actual) {
        errors.push(
          `${locale}.${key}: placeholders differ from es (${actual || "none"} vs ${expected || "none"})`,
        );
      }
    }
  }
}

if (errors.length > 0) {
  console.error("i18n dictionaries check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const root = fileURLToPath(new URL("../", import.meta.url));
console.log(`i18n dictionaries OK (${Object.keys(dictionaries.es).length} keys, ${root.trimEnd()})`);
