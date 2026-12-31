import {
  getVerticalPack,
  listVerticalPacks,
  verticalIdSchema,
  type PoliciesConfig,
  type ServiceBlock,
  type VerticalId,
} from "@ab/config";
import { translate, type MessageKey, type Translator } from "./i18n";
import type { ApiIssue } from "./types";

export type ConfigLocale = "es" | "en";
export type LeadField = "name" | "service" | "date" | "time" | "partySize";
export type AssistantTone = "friendly" | "formal" | "concise";
export type AssistantFallback = "human_handoff" | "polite_decline";
export type ValidationMode = "draft" | "publish";

export interface OwnerAlertsConfig {
  enabled: boolean;
  phone?: string;
  templateName?: string;
  templateLanguage?: string;
}

export interface TenantConfig {
  schemaVersion: number;
  retentionDays: number;
  business: {
    name: string;
    timezone: string;
    languages: ConfigLocale[];
    defaultLanguage: ConfigLocale;
    verticalId: VerticalId;
    packVersion: string;
    address?: string;
    mapsUrl?: string;
    currency?: string;
  };
  assistant: {
    enabled: boolean;
    tone: AssistantTone;
    fallback: AssistantFallback;
    autoReplyEnabled: boolean;
    maxReplyLength: number;
  };
  modules: {
    faq: boolean;
    leadCapture: boolean;
    humanHandoff: boolean;
    vacationRental: boolean;
    tours: boolean;
    restaurant: boolean;
  };
  lead: {
    requiredFields: LeadField[];
  };
  handoff: {
    enabled: boolean;
    businessHoursOnly: boolean;
    notifyWebhookUrl?: string;
  };
  notifications: {
    leadWebhookUrl?: string;
    alertWebhookUrl?: string;
    ownerAlerts?: OwnerAlertsConfig;
  };
  hours?: {
    blocks: ServiceBlock[];
    lastSeatingMinutesBeforeClose: number;
    holidayClosures: string[];
  };
  policies?: PoliciesConfig;
  [key: string]: unknown;
}

export const CONFIG_LOCALES: readonly ConfigLocale[] = ["es", "en"];
export const LEAD_FIELDS: readonly LeadField[] = ["name", "service", "date", "time", "partySize"];
export const MODULE_KEYS = [
  "faq",
  "leadCapture",
  "humanHandoff",
  "vacationRental",
  "tours",
  "restaurant",
] as const;
export const OWNER_ALERT_PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
export const OWNER_ALERT_TEMPLATE_LANGUAGE_PATTERN = /^(?:es|en)(?:_[A-Z]{2})?$/;

const FIELD_LABEL_KEYS: Record<string, MessageKey> = {
  "business.name": "config.field.business.name",
  "business.timezone": "config.field.business.timezone",
  "business.languages": "config.field.business.languages",
  "business.defaultLanguage": "config.field.business.defaultLanguage",
  "business.verticalId": "config.field.business.verticalId",
  "business.packVersion": "config.field.business.packVersion",
  "business.address": "config.field.business.address",
  "business.mapsUrl": "config.field.business.mapsUrl",
  "business.currency": "config.field.business.currency",
  "hours.blocks": "config.field.hours.blocks",
  "hours.lastSeatingMinutesBeforeClose": "config.field.hours.lastSeatingMinutesBeforeClose",
  "hours.holidayClosures": "config.field.hours.holidayClosures",
  "policies.reservations": "config.field.policies.reservations",
  retentionDays: "config.field.retentionDays",
  "assistant.enabled": "config.field.assistant.enabled",
  "assistant.autoReplyEnabled": "config.field.assistant.autoReplyEnabled",
  "assistant.tone": "config.field.assistant.tone",
  "assistant.fallback": "config.field.assistant.fallback",
  "assistant.maxReplyLength": "config.field.assistant.maxReplyLength",
  "modules.humanHandoff": "config.field.modules.humanHandoff",
  "modules.leadCapture": "config.field.modules.leadCapture",
  "lead.requiredFields": "config.field.lead.requiredFields",
  "handoff.enabled": "config.field.handoff.enabled",
  "handoff.businessHoursOnly": "config.field.handoff.businessHoursOnly",
  "handoff.notifyWebhookUrl": "config.field.handoff.notifyWebhookUrl",
  "notifications.leadWebhookUrl": "config.field.notifications.leadWebhookUrl",
  "notifications.alertWebhookUrl": "config.field.notifications.alertWebhookUrl",
  "notifications.ownerAlerts.enabled": "config.field.notifications.ownerAlerts.enabled",
  "notifications.ownerAlerts.phone": "config.field.notifications.ownerAlerts.phone",
  "notifications.ownerAlerts.templateName": "config.field.notifications.ownerAlerts.templateName",
  "notifications.ownerAlerts.templateLanguage": "config.field.notifications.ownerAlerts.templateLanguage",
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function numericValue(value: unknown, fallback: number): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function findField<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function copyOptionalString(target: Record<string, unknown>, source: Record<string, unknown>, key: string): void {
  const value = source[key];
  if (typeof value === "string") target[key] = value;
  else delete target[key];
}

function defaultModules(): TenantConfig["modules"] {
  return {
    faq: true,
    leadCapture: true,
    humanHandoff: false,
    vacationRental: false,
    tours: false,
    restaurant: false,
  };
}

export function defaultConfig(businessName = ""): TenantConfig {
  return {
    schemaVersion: 1,
    retentionDays: 90,
    business: {
      name: businessName.trim(),
      timezone: "America/Hermosillo",
      languages: ["es"],
      defaultLanguage: "es",
      verticalId: "generic",
      packVersion: getVerticalPack("generic").version,
    },
    assistant: {
      enabled: true,
      tone: "friendly",
      fallback: "polite_decline",
      autoReplyEnabled: true,
      maxReplyLength: 900,
    },
    modules: defaultModules(),
    lead: {
      requiredFields: ["name", "service", "date", "partySize"],
    },
    handoff: {
      enabled: false,
      businessHoursOnly: false,
    },
    notifications: {},
  };
}

/**
 * Keep the handoff dependency graph coherent in the editor:
 * - enabling handoff enables the humanHandoff module
 * - disabling handoff clears the human_handoff fallback
 */
export function setHandoffEnabled(config: TenantConfig, enabled: boolean): void {
  config.handoff.enabled = enabled;
  if (enabled) {
    config.modules.humanHandoff = true;
    return;
  }
  if (config.assistant.fallback === "human_handoff") {
    config.assistant.fallback = "polite_decline";
  }
}

export function setAssistantFallback(
  config: TenantConfig,
  fallback: AssistantFallback,
): void {
  config.assistant.fallback = fallback;
  if (fallback === "human_handoff") {
    setHandoffEnabled(config, true);
  }
}

export function setModuleEnabled(
  config: TenantConfig,
  key: keyof TenantConfig["modules"],
  enabled: boolean,
): void {
  config.modules[key] = enabled;
  if (key === "humanHandoff" && !enabled && config.handoff.enabled) {
    setHandoffEnabled(config, false);
  }
}

export function isHandoffWebhookMissing(config: TenantConfig): boolean {
  return config.handoff.enabled && !config.handoff.notifyWebhookUrl?.trim();
}

/**
 * Fill missing known fields with safe defaults while preserving unknown fields
 * (root and nested) so the advanced JSON editor does not drop future options.
 */
export function normalizeLoadedConfig(raw: unknown, fallbackName = ""): TenantConfig {
  const base = defaultConfig(fallbackName);
  if (!isPlainObject(raw)) return base;

  const rawBusiness = isPlainObject(raw.business) ? raw.business : {};
  const rawLanguages = Array.isArray(rawBusiness.languages)
    ? rawBusiness.languages.filter(
        (value): value is ConfigLocale => value === "es" || value === "en",
      )
    : [];
  const languages = rawLanguages.length > 0
    ? Array.from(new Set(rawLanguages))
    : [...base.business.languages];
  const requestedDefault = rawBusiness.defaultLanguage;
  const defaultLanguage: ConfigLocale =
    requestedDefault === "es" || requestedDefault === "en"
      ? requestedDefault
      : languages[0] ?? "es";
  const parsedVerticalId = verticalIdSchema.safeParse(rawBusiness.verticalId);
  const verticalId: VerticalId = parsedVerticalId.success
    ? parsedVerticalId.data
    : base.business.verticalId;
  const pack = getVerticalPack(verticalId);
  const packVersion =
    typeof rawBusiness.packVersion === "string" &&
    /^\d+\.\d+\.\d+$/.test(rawBusiness.packVersion)
      ? rawBusiness.packVersion
      : pack.version;
  const business: Record<string, unknown> = {
    ...base.business,
    ...rawBusiness,
    name: stringValue(rawBusiness.name, base.business.name),
    timezone: stringValue(rawBusiness.timezone, base.business.timezone),
    languages,
    defaultLanguage: languages.includes(defaultLanguage) ? defaultLanguage : languages[0] ?? "es",
    verticalId,
    packVersion,
  };
  for (const key of ["address", "mapsUrl", "currency"] as const) {
    if (typeof rawBusiness[key] === "string" && rawBusiness[key].trim() !== "") {
      business[key] = rawBusiness[key];
    } else if (key in business) {
      delete business[key];
    }
  }

  const rawAssistant = isPlainObject(raw.assistant) ? raw.assistant : {};
  const assistant = {
    ...base.assistant,
    ...rawAssistant,
    enabled: booleanValue(rawAssistant.enabled, base.assistant.enabled),
    autoReplyEnabled: booleanValue(rawAssistant.autoReplyEnabled, base.assistant.autoReplyEnabled),
    tone: findField(rawAssistant.tone, ["friendly", "formal", "concise"] as const, base.assistant.tone),
    fallback: findField(
      rawAssistant.fallback,
      ["human_handoff", "polite_decline"] as const,
      base.assistant.fallback,
    ),
    maxReplyLength: numericValue(rawAssistant.maxReplyLength, base.assistant.maxReplyLength),
  } as TenantConfig["assistant"];

  const rawModules = isPlainObject(raw.modules) ? raw.modules : {};
  const modules = { ...base.modules, ...rawModules } as Record<string, unknown>;
  for (const key of MODULE_KEYS) {
    modules[key] = booleanValue(rawModules[key], base.modules[key]);
  }

  const rawLead = isPlainObject(raw.lead) ? raw.lead : {};
  const rawLeadFields = Array.isArray(rawLead.requiredFields)
    ? rawLead.requiredFields.filter(
        (value): value is LeadField =>
          typeof value === "string" && (LEAD_FIELDS as readonly string[]).includes(value),
      )
    : null;
  const lead = {
    ...base.lead,
    ...rawLead,
    requiredFields: rawLeadFields
      ? Array.from(new Set(rawLeadFields))
      : [...base.lead.requiredFields],
  } as TenantConfig["lead"];

  const rawHandoff = isPlainObject(raw.handoff) ? raw.handoff : {};
  const handoff = {
    ...base.handoff,
    ...rawHandoff,
    enabled: booleanValue(rawHandoff.enabled, base.handoff.enabled),
    businessHoursOnly: booleanValue(rawHandoff.businessHoursOnly, base.handoff.businessHoursOnly),
  } as Record<string, unknown>;
  copyOptionalString(handoff, rawHandoff, "notifyWebhookUrl");
  if (handoff.enabled === true || assistant.fallback === "human_handoff") {
    handoff.enabled = true;
    modules.humanHandoff = true;
  }

  const rawNotifications = isPlainObject(raw.notifications) ? raw.notifications : {};
  const notifications = { ...rawNotifications } as Record<string, unknown>;
  for (const key of ["leadWebhookUrl", "alertWebhookUrl"] as const) {
    copyOptionalString(notifications, rawNotifications, key);
  }
  let ownerAlerts: OwnerAlertsConfig | undefined;
  if (isPlainObject(rawNotifications.ownerAlerts)) {
    const rawOwner = rawNotifications.ownerAlerts;
    ownerAlerts = {
      ...rawOwner,
      enabled: booleanValue(rawOwner.enabled, false),
    } as OwnerAlertsConfig;
    for (const key of ["phone", "templateName", "templateLanguage"] as const) {
      if (typeof rawOwner[key] === "string") ownerAlerts[key] = rawOwner[key] as string;
      else delete ownerAlerts[key];
    }
    notifications.ownerAlerts = ownerAlerts;
  } else {
    delete notifications.ownerAlerts;
  }

  let hours: TenantConfig["hours"];
  if (isPlainObject(raw.hours)) {
    const rawBlocks = Array.isArray(raw.hours.blocks) ? raw.hours.blocks : [];
    const blocks: ServiceBlock[] = rawBlocks
      .filter((block): block is Record<string, unknown> => isPlainObject(block))
      .map((block) => ({
        ...block,
        key: stringValue(block.key, "hours"),
        enabled: booleanValue(block.enabled, false),
        days: Array.isArray(block.days)
          ? block.days.filter(
              (day): day is ServiceBlock["days"][number] =>
                day === "mon" ||
                day === "tue" ||
                day === "wed" ||
                day === "thu" ||
                day === "fri" ||
                day === "sat" ||
                day === "sun",
            )
          : [],
        open: stringValue(block.open, "09:00"),
        close: stringValue(block.close, "18:00"),
      })) as ServiceBlock[];
    hours = {
      ...raw.hours,
      blocks,
      lastSeatingMinutesBeforeClose: numericValue(
        raw.hours.lastSeatingMinutesBeforeClose,
        0,
      ),
      holidayClosures: Array.isArray(raw.hours.holidayClosures)
        ? raw.hours.holidayClosures.filter((value): value is string => typeof value === "string")
        : [],
    } as TenantConfig["hours"];
  }
  const policies = isPlainObject(raw.policies)
    ? ({ ...raw.policies } as PoliciesConfig)
    : undefined;

  return {
    ...raw,
    schemaVersion: numericValue(raw.schemaVersion, base.schemaVersion),
    retentionDays: numericValue(raw.retentionDays, base.retentionDays),
    business: business as TenantConfig["business"],
    assistant,
    modules: modules as unknown as TenantConfig["modules"],
    lead,
    handoff: handoff as unknown as TenantConfig["handoff"],
    notifications: notifications as unknown as TenantConfig["notifications"],
    ...(hours ? { hours } : {}),
    ...(policies ? { policies } : {}),
  } as TenantConfig;
}

/**
 * Canonical payload sent to PUT /settings/draft and POST /settings/publish:
 * trims required strings, omits empty optional fields, and keeps unknown keys.
 */
export function buildPayload(config: TenantConfig): TenantConfig {
  const payload = structuredClone(config) as unknown as Record<string, unknown>;

  const business = isPlainObject(payload.business) ? { ...payload.business } : {};
  business.name = typeof business.name === "string" ? business.name.trim() : "";
  business.timezone = typeof business.timezone === "string" ? business.timezone.trim() : "";
  const languages = Array.isArray(business.languages)
    ? Array.from(
        new Set(
          business.languages.filter(
            (value): value is ConfigLocale => value === "es" || value === "en",
          ),
        ),
      )
    : [];
  business.languages = languages;
  business.defaultLanguage =
    business.defaultLanguage === "es" || business.defaultLanguage === "en"
      ? business.defaultLanguage
      : languages[0] ?? "es";
  for (const key of ["address", "mapsUrl", "currency"] as const) {
    if (typeof business[key] === "string") {
      const trimmed = (business[key] as string).trim();
      if (trimmed) business[key] = trimmed;
      else delete business[key];
    } else if (business[key] !== undefined) {
      delete business[key];
    }
  }
  payload.business = business;

  const assistant = isPlainObject(payload.assistant) ? { ...payload.assistant } : {};
  if (typeof assistant.maxReplyLength !== "number") assistant.maxReplyLength = Number.NaN;
  payload.assistant = assistant;
  payload.retentionDays =
    typeof payload.retentionDays === "number" ? payload.retentionDays : Number.NaN;

  const handoff = isPlainObject(payload.handoff) ? { ...payload.handoff } : {};
  if (typeof handoff.notifyWebhookUrl === "string") {
    const trimmed = handoff.notifyWebhookUrl.trim();
    if (trimmed) handoff.notifyWebhookUrl = trimmed;
    else delete handoff.notifyWebhookUrl;
  } else {
    delete handoff.notifyWebhookUrl;
  }
  payload.handoff = handoff;

  const notifications = isPlainObject(payload.notifications)
    ? { ...payload.notifications }
    : {};
  for (const key of ["leadWebhookUrl", "alertWebhookUrl"] as const) {
    const value = notifications[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) notifications[key] = trimmed;
      else delete notifications[key];
    } else if (value !== undefined) {
      delete notifications[key];
    }
  }
  if (isPlainObject(notifications.ownerAlerts)) {
    const owner = { ...notifications.ownerAlerts } as Record<string, unknown>;
    owner.enabled = booleanValue(owner.enabled, false);
    for (const key of ["phone", "templateName", "templateLanguage"] as const) {
      const value = owner[key];
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (trimmed) owner[key] = trimmed;
        else delete owner[key];
      } else if (value !== undefined) {
        delete owner[key];
      }
    }
    if (owner.enabled === false && Object.keys(owner).length === 1) {
      delete notifications.ownerAlerts;
    } else {
      notifications.ownerAlerts = owner;
    }
  } else {
    delete notifications.ownerAlerts;
  }
  payload.notifications = notifications;

  return payload as unknown as TenantConfig;
}

export function configKey(config: TenantConfig): string {
  return JSON.stringify(buildPayload(config));
}

export function configToJson(config: TenantConfig): string {
  return JSON.stringify(config, null, 2);
}

export function parseJsonConfig(
  text: string,
  fallbackName = "",
  t?: Translator,
): { ok: true; config: TenantConfig } | { ok: false; message: string } {
  const tr: Translator = t ?? ((key) => translate("es", key));
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, message: tr("config.validation.jsonInvalid") };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, message: tr("config.validation.jsonNotObject") };
  }
  return { ok: true, config: normalizeLoadedConfig(parsed, fallbackName) };
}

function validateOptionalUrl(
  value: string | undefined,
  path: string,
  add: (path: string, message: string) => void,
  t: Translator,
): void {
  if (value === undefined || value.trim() === "") return;
  try {
    new URL(value.trim());
  } catch {
    add(path, t("config.validation.urlInvalid"));
  }
}

/**
 * Mirrors the server draft/publish rules enough to show errors early; the API
 * remains the source of truth and its 422 issues are mapped the same way.
 */
export function validateClient(
  config: TenantConfig,
  t: Translator,
  mode: ValidationMode = "draft",
): ApiIssue[] {
  const issues: ApiIssue[] = [];
  const add = (path: string, message: string) => {
    issues.push({ path, message });
  };

  if (config.business.name.trim().length === 0) {
    add("business.name", t("config.validation.businessNameRequired"));
  }
  if (config.business.timezone.trim().length === 0) {
    add("business.timezone", t("config.validation.timezoneRequired"));
  }
  if (config.business.languages.length === 0) {
    add("business.languages", t("config.validation.languagesMin"));
  } else if (!config.business.languages.includes(config.business.defaultLanguage)) {
    add(
      "business.defaultLanguage",
      t("config.validation.defaultLanguageIncluded"),
    );
  }
  if (
    !Number.isInteger(config.retentionDays) ||
    config.retentionDays < 7 ||
    config.retentionDays > 3650
  ) {
    add("retentionDays", t("config.validation.retentionRange"));
  }
  if (
    !Number.isInteger(config.assistant.maxReplyLength) ||
    config.assistant.maxReplyLength < 100 ||
    config.assistant.maxReplyLength > 4000
  ) {
    add("assistant.maxReplyLength", t("config.validation.maxReplyLengthRange"));
  }

  if (config.business.mapsUrl !== undefined && config.business.mapsUrl.trim() !== "") {
    validateOptionalUrl(config.business.mapsUrl, "business.mapsUrl", add, t);
  }
  if (
    config.business.currency !== undefined &&
    !/^[A-Z]{3}$/.test(config.business.currency)
  ) {
    add("business.currency", t("config.validation.currencyFormat"));
  }
  if (config.hours !== undefined) {
    if (!isPlainObject(config.hours) || !Array.isArray(config.hours.blocks)) {
      add("hours", t("config.validation.hoursInvalid"));
    } else {
      for (const block of config.hours.blocks) {
        if (!isPlainObject(block)) {
          add("hours.blocks", t("config.validation.hoursInvalid"));
          continue;
        }
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(block.open))) {
          add("hours.blocks", t("config.validation.timeFormat"));
        }
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(block.close))) {
          add("hours.blocks", t("config.validation.timeFormat"));
        }
      }
    }
  }
  validateOptionalUrl(config.handoff.notifyWebhookUrl, "handoff.notifyWebhookUrl", add, t);
  validateOptionalUrl(config.notifications.leadWebhookUrl, "notifications.leadWebhookUrl", add, t);
  validateOptionalUrl(config.notifications.alertWebhookUrl, "notifications.alertWebhookUrl", add, t);

  const owner = config.notifications.ownerAlerts;
  if (owner) {
    const phone = owner.phone?.trim() ?? "";
    if (phone && !OWNER_ALERT_PHONE_PATTERN.test(phone)) {
      add(
        "notifications.ownerAlerts.phone",
        t("config.validation.phoneFormat"),
      );
    }
    const templateName = owner.templateName?.trim() ?? "";
    if (templateName && templateName.length > 64) {
      add("notifications.ownerAlerts.templateName", t("config.validation.templateNameMax"));
    }
    const templateLanguage = owner.templateLanguage?.trim() ?? "";
    if (templateLanguage && !OWNER_ALERT_TEMPLATE_LANGUAGE_PATTERN.test(templateLanguage)) {
      add(
        "notifications.ownerAlerts.templateLanguage",
        t("config.validation.templateLanguageFormat"),
      );
    }
  }

  if (mode === "publish") {
    if (config.handoff.enabled) {
      if (!config.modules.humanHandoff) {
        add(
          "modules.humanHandoff",
          t("config.validation.handoffModuleRequired"),
        );
      }
      if (!config.handoff.notifyWebhookUrl?.trim()) {
        add(
          "handoff.notifyWebhookUrl",
          t("config.validation.handoffWebhookRequired"),
        );
      }
    }
    if (config.assistant.fallback === "human_handoff" && !config.handoff.enabled) {
      add(
        "assistant.fallback",
        t("config.validation.assistantFallbackHandoff"),
      );
    }
    const pack = getVerticalPack(config.business.verticalId);
    const requirements = pack.publishRequirements;
    if (requirements.address && !config.business.address?.trim()) {
      add("business.address", t("config.validation.addressRequiredRestaurant"));
    }
    if (requirements.reservationPolicy && !config.policies?.reservations) {
      add("policies.reservations", t("config.validation.reservationPolicyRequired"));
    }
    if (requirements.hoursBlock) {
      const enabledBlocks =
        isPlainObject(config.hours) && Array.isArray(config.hours.blocks)
          ? config.hours.blocks.filter((block) => block.enabled)
          : [];
      if (enabledBlocks.length === 0) {
        add("hours.blocks", t("config.validation.hoursBlockRequired"));
      } else if (enabledBlocks.some((block) => block.days.length === 0)) {
        add("hours.blocks", t("config.validation.hoursBlockDaysRequired"));
      }
    }
    if (owner?.enabled) {
      if (!owner.phone?.trim()) {
        add(
          "notifications.ownerAlerts.phone",
          t("config.validation.ownerPhoneRequired"),
        );
      }
      if (!owner.templateName?.trim()) {
        add(
          "notifications.ownerAlerts.templateName",
          t("config.validation.ownerTemplateNameRequired"),
        );
      }
      if (!owner.templateLanguage?.trim()) {
        add(
          "notifications.ownerAlerts.templateLanguage",
          t("config.validation.ownerTemplateLanguageRequired"),
        );
      }
    }
  }

  return issues;
}

export function issueLabel(issue: ApiIssue, t: Translator): string {
  const key = FIELD_LABEL_KEYS[issue.path];
  const label = key ? t(key) : null;
  return label ? `${label}: ${issue.message}` : `${issue.path}: ${issue.message}`;
}

export const VERTICAL_OPTIONS = listVerticalPacks();

export function packLabel(
  verticalId: VerticalId,
  locale: ConfigLocale,
): string {
  return getVerticalPack(verticalId).name[locale];
}

export interface VerticalSelectionImpact {
  fromVerticalId: VerticalId;
  toVerticalId: VerticalId;
  fromPackVersion: string;
  toPackVersion: string;
  currency: {
    outcome: "defaulted" | "preserved";
    value: string;
  };
  leadFields: {
    outcome: "defaulted" | "preserved";
    previous: LeadField[];
    next: LeadField[];
  };
  hours: {
    outcome: "created" | "preserved" | "not-applicable";
  };
  policies: {
    outcome: "created" | "preserved" | "not-applicable";
  };
  modules: Array<{
    key: keyof TenantConfig["modules"];
    from: boolean;
    to: boolean;
  }>;
  vocabularyChanged: boolean;
}

export function previewVerticalSelection(
  config: TenantConfig,
  verticalId: VerticalId,
): { next: TenantConfig; impact: VerticalSelectionImpact } {
  const previousPack = getVerticalPack(config.business.verticalId);
  const pack = getVerticalPack(verticalId);
  const next = structuredClone(config);

  next.business.verticalId = verticalId;
  next.business.packVersion = pack.version;

  const currencyDefaulted = !next.business.currency;
  if (currencyDefaulted) next.business.currency = pack.defaultCurrency;

  const leadFieldsDefaulted =
    JSON.stringify(next.lead.requiredFields) ===
    JSON.stringify(previousPack.defaultLeadFields);
  if (leadFieldsDefaulted) {
    next.lead.requiredFields = [...pack.defaultLeadFields];
  }

  let hoursOutcome: VerticalSelectionImpact["hours"]["outcome"];
  if (pack.capabilities.hours && !next.hours) {
    next.hours = {
      blocks: pack.hoursBlocks.map((block) => ({
        key: block.key,
        enabled: false,
        days: [],
        open: block.suggestedOpen,
        close: block.suggestedClose,
      })),
      lastSeatingMinutesBeforeClose: 0,
      holidayClosures: [],
    };
    hoursOutcome = "created";
  } else if (next.hours) {
    hoursOutcome = "preserved";
  } else {
    hoursOutcome = "not-applicable";
  }

  let policiesOutcome: VerticalSelectionImpact["policies"]["outcome"];
  if (pack.publishRequirements.reservationPolicy && !next.policies) {
    next.policies = {};
    policiesOutcome = "created";
  } else if (next.policies) {
    policiesOutcome = "preserved";
  } else {
    policiesOutcome = "not-applicable";
  }

  // Keep the existing vertical module flags honest: only the selected pack's
  // module is marked active; non-vertical modules stay untouched.
  const beforeModules = { ...next.modules };
  next.modules.vacationRental = false;
  next.modules.tours = false;
  next.modules.restaurant = false;
  if (pack.moduleKey) next.modules[pack.moduleKey] = true;
  const modules = MODULE_KEYS.filter(
    (key) => beforeModules[key] !== next.modules[key],
  ).map((key) => ({
    key,
    from: beforeModules[key],
    to: next.modules[key],
  }));

  return {
    next,
    impact: {
      fromVerticalId: config.business.verticalId,
      toVerticalId: verticalId,
      fromPackVersion: config.business.packVersion,
      toPackVersion: pack.version,
      currency: {
        outcome: currencyDefaulted ? "defaulted" : "preserved",
        value: next.business.currency ?? "",
      },
      leadFields: {
        outcome: leadFieldsDefaulted ? "defaulted" : "preserved",
        previous: [...config.lead.requiredFields],
        next: [...next.lead.requiredFields],
      },
      hours: { outcome: hoursOutcome },
      policies: { outcome: policiesOutcome },
      modules,
      vocabularyChanged:
        JSON.stringify(previousPack.vocabulary) !==
        JSON.stringify(pack.vocabulary),
    },
  };
}

export function applyVerticalSelection(
  config: TenantConfig,
  verticalId: VerticalId,
): TenantConfig {
  return previewVerticalSelection(config, verticalId).next;
}

export function ensurePackHours(config: TenantConfig): NonNullable<TenantConfig["hours"]> {
  if (config.hours) return config.hours;
  const pack = getVerticalPack(config.business.verticalId);
  return {
    blocks: pack.hoursBlocks.map((block) => ({
      key: block.key,
      enabled: false,
      days: [],
      open: block.suggestedOpen,
      close: block.suggestedClose,
    })),
    lastSeatingMinutesBeforeClose: 0,
    holidayClosures: [],
  };
}
