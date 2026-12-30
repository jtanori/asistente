import type { ZodError } from "zod";
import { tenantConfigSchema } from "./schema.ts";
import { getVerticalPack } from "./verticals.ts";
import type { TenantConfig } from "./schema.ts";

export interface ConfigIssue {
  path: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; config: TenantConfig }
  | { ok: false; issues: ConfigIssue[] };

function toIssues(error: ZodError): ConfigIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

/** Schema validation plus the draft-only rule: defaultLanguage ∈ languages. */
export function validateDraftConfig(input: unknown): ValidationResult {
  const parsed = tenantConfigSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, issues: toIssues(parsed.error) };
  }

  const config = parsed.data;
  if (!config.business.languages.includes(config.business.defaultLanguage)) {
    return {
      ok: false,
      issues: [
        {
          path: "business.defaultLanguage",
          message: "must be one of business.languages",
        },
      ],
    };
  }

  if (config.business.mapsUrl !== undefined && config.business.mapsUrl.trim() === "") {
    delete config.business.mapsUrl;
  }

  return { ok: true, config };
}

/**
 * Draft rules plus the publish rules:
 *  - handoff.enabled requires modules.humanHandoff and handoff.notifyWebhookUrl
 *  - assistant.fallback "human_handoff" requires handoff.enabled
 *  - pack publishRequirements (restaurant currently requires address, reservation policy and confirmed hours)
 */
export function validatePublishConfig(input: unknown): ValidationResult {
  const draft = validateDraftConfig(input);
  if (!draft.ok) return draft;

  const { config } = draft;
  const issues: ConfigIssue[] = [];

  if (config.handoff.enabled) {
    if (!config.modules.humanHandoff) {
      issues.push({
        path: "modules.humanHandoff",
        message: "must be enabled when handoff.enabled is true",
      });
    }
    if (!config.handoff.notifyWebhookUrl) {
      issues.push({
        path: "handoff.notifyWebhookUrl",
        message: "is required when handoff.enabled is true",
      });
    }
  }

  if (config.assistant.fallback === "human_handoff" && !config.handoff.enabled) {
    issues.push({
      path: "assistant.fallback",
      message: "'human_handoff' requires handoff.enabled to be true",
    });
  }

  const ownerAlerts = config.notifications.ownerAlerts;
  if (ownerAlerts?.enabled) {
    if (!ownerAlerts.phone) {
      issues.push({
        path: "notifications.ownerAlerts.phone",
        message: "is required when ownerAlerts.enabled is true",
      });
    }
    if (!ownerAlerts.templateName) {
      issues.push({
        path: "notifications.ownerAlerts.templateName",
        message: "is required when ownerAlerts.enabled is true",
      });
    }
    if (!ownerAlerts.templateLanguage) {
      issues.push({
        path: "notifications.ownerAlerts.templateLanguage",
        message: "is required when ownerAlerts.enabled is true",
      });
    }
  }

  const pack = getVerticalPack(config.business.verticalId);
  const requirements = pack.publishRequirements;
  if (requirements.address && !config.business.address?.trim()) {
    issues.push({
      path: "business.address",
      message: `is required for the ${pack.id} pack`,
    });
  }
  if (requirements.reservationPolicy && !config.policies?.reservations) {
    issues.push({
      path: "policies.reservations",
      message: `is required for the ${pack.id} pack`,
    });
  }
  if (requirements.hoursBlock) {
    const enabledBlocks = config.hours?.blocks.filter((block) => block.enabled) ?? [];
    if (enabledBlocks.length === 0) {
      issues.push({
        path: "hours.blocks",
        message: `at least one enabled service block is required for the ${pack.id} pack`,
      });
    } else if (enabledBlocks.some((block) => block.days.length === 0)) {
      issues.push({
        path: "hours.blocks",
        message: "every enabled service block requires at least one day",
      });
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, config };
}
