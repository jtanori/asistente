import type { ZodError } from "zod";
import { tenantConfigSchema } from "./schema.ts";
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

  return { ok: true, config };
}

/**
 * Draft rules plus the publish rules:
 *  - handoff.enabled requires modules.humanHandoff and handoff.notifyWebhookUrl
 *  - assistant.fallback "human_handoff" requires handoff.enabled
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

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, config };
}
