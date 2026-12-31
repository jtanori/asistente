import {
  buildPayload,
  normalizeLoadedConfig,
  type TenantConfig,
} from "@/lib/config-model";
import type { MessageKey } from "@/lib/i18n";

export type SettingsIssueDestination =
  | { kind: "field"; sectionId: string; fieldPath: string }
  | { kind: "route"; href: string }
  | { kind: "none" };

export function resolveSettingsIssueDestination(
  path: string,
): SettingsIssueDestination {
  if (path.startsWith("business.") || path === "retentionDays") {
    return { kind: "field", sectionId: "negocio", fieldPath: path };
  }
  if (path.startsWith("notifications.ownerAlerts.")) {
    return { kind: "field", sectionId: "avisos", fieldPath: path };
  }
  if (
    path === "handoff.notifyWebhookUrl" ||
    path === "notifications.leadWebhookUrl" ||
    path === "notifications.alertWebhookUrl"
  ) {
    return { kind: "field", sectionId: "integraciones", fieldPath: path };
  }
  if (path.startsWith("hours.") || path.startsWith("policies.")) {
    return { kind: "route", href: "/knowledge?view=information" };
  }
  if (path === "assistant.fallback") {
    return { kind: "route", href: "/assistant?tab=si-no-sabe" };
  }
  if (
    path.startsWith("assistant.") ||
    path.startsWith("modules.") ||
    path === "handoff.enabled" ||
    path === "handoff.businessHoursOnly"
  ) {
    return { kind: "route", href: "/assistant?tab=personalidad" };
  }
  return { kind: "none" };
}

const DIFF_SECTIONS: ReadonlyArray<{ key: string; labelKey: MessageKey }> = [
  { key: "business", labelKey: "settings.nav.business" },
  { key: "retentionDays", labelKey: "settings.business.retentionDays" },
  { key: "assistant", labelKey: "settings.section.replies" },
  { key: "modules", labelKey: "settings.section.capabilities" },
  { key: "lead", labelKey: "settings.leadFieldsLegend" },
  { key: "handoff", labelKey: "settings.section.handoff" },
  { key: "notifications", labelKey: "settings.section.notifications" },
  { key: "hours", labelKey: "settings.diff.section.hours" },
  { key: "policies", labelKey: "settings.diff.section.policies" },
];

export interface SettingsDiffResult {
  hasPublished: boolean;
  changed: Array<{ key: string; labelKey: MessageKey }>;
}

export function diffSettingsSections(
  current: TenantConfig,
  publishedRaw: unknown,
  fallbackName = "",
): SettingsDiffResult {
  if (publishedRaw === null || publishedRaw === undefined) {
    return { hasPublished: false, changed: [] };
  }
  const currentPayload = buildPayload(current) as unknown as Record<string, unknown>;
  const publishedPayload = buildPayload(
    normalizeLoadedConfig(publishedRaw, fallbackName),
  ) as unknown as Record<string, unknown>;

  const changed: Array<{ key: string; labelKey: MessageKey }> = [];
  const knownKeys = new Set<string>();
  for (const section of DIFF_SECTIONS) {
    knownKeys.add(section.key);
    if (
      JSON.stringify(currentPayload[section.key] ?? null) !==
      JSON.stringify(publishedPayload[section.key] ?? null)
    ) {
      changed.push({ key: section.key, labelKey: section.labelKey });
    }
  }
  const otherKeys = Array.from(
    new Set([...Object.keys(currentPayload), ...Object.keys(publishedPayload)]),
  ).filter((key) => !knownKeys.has(key) && key !== "schemaVersion");
  if (
    otherKeys.some(
      (key) =>
        JSON.stringify(currentPayload[key] ?? null) !==
        JSON.stringify(publishedPayload[key] ?? null),
    )
  ) {
    changed.push({ key: "other", labelKey: "settings.diff.section.other" });
  }
  return { hasPublished: true, changed };
}
