import type { TenantConfig } from "@ab/config";

export interface SeedConfigInput {
  handoffWebhookUrl?: string | undefined;
}

export interface SeedConfigResult {
  config: TenantConfig;
  warnings: string[];
}

/**
 * Builds the published configuration for the demo tenant.
 * Without MAKE_HANDOFF_WEBHOOK_URL the handoff is switched off and the
 * assistant falls back to a polite decline instead of an unreachable webhook.
 */
export function buildSeedConfig(input: SeedConfigInput): SeedConfigResult {
  const handoffWebhookUrl = input.handoffWebhookUrl?.trim();
  const handoffEnabled = Boolean(handoffWebhookUrl);
  const warnings: string[] = [];

  if (!handoffEnabled) {
    warnings.push(
      "MAKE_HANDOFF_WEBHOOK_URL is not set: seeding handoff.enabled=false with fallback=polite_decline",
    );
  }

  const handoff: TenantConfig["handoff"] = {
    enabled: handoffEnabled,
    businessHoursOnly: false,
  };
  if (handoffWebhookUrl) {
    handoff.notifyWebhookUrl = handoffWebhookUrl;
  }

  const config: TenantConfig = {
    schemaVersion: 1,
    // B8: messages and events are kept for 90 days by default.
    retentionDays: 90,
    business: {
      name: "Casa Pelícano (Demo)",
      timezone: "America/Hermosillo",
      languages: ["es", "en"],
      defaultLanguage: "es",
      verticalId: "generic",
      packVersion: "1.0.0",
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
      humanHandoff: true,
      vacationRental: true,
      tours: false,
      restaurant: false,
    },
    lead: {
      requiredFields: ["name", "service", "date", "partySize"],
    },
    handoff,
    notifications: {},
  };

  return { config, warnings };
}
