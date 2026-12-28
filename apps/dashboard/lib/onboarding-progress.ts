import { normalizeLoadedConfig, validateClient } from "./config-model";
import type { TenantConfig } from "./config-model";
import type { MessageKey, Translator } from "./i18n";
import type { DashboardHealth, KnowledgeItem, SettingsResponse } from "./types";

export type OnboardingStepId =
  | "business"
  | "schedule"
  | "menu"
  | "knowledge"
  | "behavior"
  | "try"
  | "review";

export type OnboardingStepStatus =
  | "complete"
  | "pending"
  | "attention"
  | "optional"
  | "unavailable";

export type OnboardingCompletionState =
  | "live"
  | "ready_not_connected"
  | "saved_incomplete";

export interface OnboardingStep {
  id: OnboardingStepId;
  number: number;
  title: string;
  status: OnboardingStepStatus;
  detail: string;
}

export interface OnboardingProgress {
  steps: OnboardingStep[];
  completed: number;
  total: 7;
  nextStepId: OnboardingStepId | null;
  completionState: OnboardingCompletionState;
}

export const ONBOARDING_STEPS: ReadonlyArray<{
  id: OnboardingStepId;
  number: number;
  titleKey: MessageKey;
}> = [
  { id: "business", number: 1, titleKey: "onboarding.steps.business" },
  { id: "schedule", number: 2, titleKey: "onboarding.steps.schedule" },
  { id: "menu", number: 3, titleKey: "onboarding.steps.menu" },
  { id: "knowledge", number: 4, titleKey: "onboarding.steps.knowledge" },
  { id: "behavior", number: 5, titleKey: "onboarding.steps.behavior" },
  { id: "try", number: 6, titleKey: "onboarding.steps.try" },
  { id: "review", number: 7, titleKey: "onboarding.steps.review" },
];

const NON_BLOCKING_STATUSES: ReadonlySet<OnboardingStepStatus> = new Set([
  "complete",
  "optional",
  "unavailable",
]);

export function onboardingStepIdFromNumber(
  value: string | null | undefined,
): OnboardingStepId | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  return ONBOARDING_STEPS.find((step) => step.number === parsed)?.id ?? null;
}

export function onboardingStepNumber(id: OnboardingStepId): number {
  return ONBOARDING_STEPS.find((step) => step.id === id)?.number ?? 1;
}

export function onboardingStepTitle(id: OnboardingStepId, t: Translator): string {
  const key = ONBOARDING_STEPS.find((step) => step.id === id)?.titleKey;
  return key ? t(key) : id;
}

/**
 * Completion states are derived only from real persisted settings and
 * dashboard health:
 * - live: a published config exists and WhatsApp is active;
 * - ready_not_connected: a published config exists but WhatsApp is not live;
 * - saved_incomplete: nothing has been published yet.
 */
export function deriveOnboardingCompletionState(input: {
  settings: SettingsResponse | null;
  health: DashboardHealth | null;
}): OnboardingCompletionState {
  const published = input.settings?.published;
  if (published === null || published === undefined) return "saved_incomplete";

  const normalized = normalizeLoadedConfig(published, "");
  const assistantLive =
    normalized.assistant.enabled && normalized.assistant.autoReplyEnabled;

  if (input.health?.whatsapp.active === true && assistantLive) return "live";
  return "ready_not_connected";
}

export function deriveOnboardingSteps(
  input: {
    config: TenantConfig;
    settings: SettingsResponse | null;
    knowledge: KnowledgeItem[];
    health: DashboardHealth | null;
    tryDone: boolean;
  },
  t: Translator,
): OnboardingProgress {
  const { config, settings, knowledge, health, tryDone } = input;
  const draftIssues = validateClient(config, t, "draft");
  const publishIssues = validateClient(config, t, "publish");

  const businessReady = !draftIssues.some((issue) =>
    issue.path.startsWith("business."),
  );
  const scheduleReady = !publishIssues.some(
    (issue) =>
      issue.path.startsWith("hours.") || issue.path.startsWith("policies."),
  );
  const behaviorDraftIssues = draftIssues.filter(
    (issue) =>
      issue.path.startsWith("assistant.") ||
      issue.path.startsWith("modules.") ||
      issue.path.startsWith("lead.") ||
      issue.path.startsWith("handoff."),
  );
  const behaviorPublishIssues = publishIssues.filter(
    (issue) =>
      issue.path.startsWith("assistant.") ||
      issue.path.startsWith("modules.") ||
      issue.path.startsWith("lead.") ||
      issue.path.startsWith("handoff."),
  );

  const publishedKnowledge = knowledge.filter(
    (item) => item.status === "published",
  ).length;
  const draftKnowledge = knowledge.filter((item) => item.status === "draft").length;

  const completionState = deriveOnboardingCompletionState({ settings, health });
  const hasSettings = settings !== null;
  const hasPublished = Boolean(settings?.published);
  const hasDraft = Boolean(settings?.draft);

  const statuses: Record<
    OnboardingStepId,
    { status: OnboardingStepStatus; detail: string }
  > = {
    business: businessReady
      ? {
          status: "complete",
          detail: t("onboarding.detail.businessComplete"),
        }
      : {
          status: "pending",
          detail: t("onboarding.detail.businessPending"),
        },
    schedule: scheduleReady
      ? {
          status: "complete",
          detail: t("onboarding.detail.scheduleComplete"),
        }
      : {
          status: "pending",
          detail: t("onboarding.detail.schedulePending"),
        },
    menu: {
      status: "optional",
      detail: t("onboarding.detail.menuOptional"),
    },
    knowledge:
      publishedKnowledge > 0
        ? {
            status: "complete",
            detail: t("onboarding.detail.knowledgePublished", {
              count: publishedKnowledge,
            }),
          }
        : draftKnowledge > 0
          ? {
              status: "attention",
              detail: t("onboarding.detail.knowledgeDrafts", {
                count: draftKnowledge,
              }),
            }
          : {
              status: "pending",
              detail: t("onboarding.detail.knowledgePending"),
            },
    behavior:
      behaviorDraftIssues.length > 0
        ? {
            status: "pending",
            detail: t("onboarding.detail.behaviorPending"),
          }
        : behaviorPublishIssues.length > 0
          ? {
              status: "attention",
              detail: t("onboarding.detail.behaviorReview"),
            }
          : {
              status: "complete",
              detail: t("onboarding.detail.behaviorComplete"),
            },
    try: tryDone
      ? {
          status: "complete",
          detail: t("onboarding.detail.tryComplete"),
        }
      : {
          status: "pending",
          detail: t("onboarding.detail.tryPending"),
        },
    review: !hasSettings || (!hasPublished && !hasDraft)
      ? {
          status: "pending",
          detail: t("onboarding.detail.publishPending"),
        }
      : hasDraft
        ? {
            status: "attention",
            detail: t("onboarding.detail.publishDraft"),
          }
        : completionState === "live"
          ? {
              status: "complete",
              detail: t("onboarding.detail.publishComplete", {
                version: settings?.publishedVersion
                  ? ` v${settings.publishedVersion}`
                  : "",
              }),
            }
          : {
              status: "attention",
              detail: t("onboarding.detail.reviewPublished"),
            },
  };

  const steps = ONBOARDING_STEPS.map((step) => ({
    id: step.id,
    number: step.number,
    title: t(step.titleKey),
    ...statuses[step.id],
  }));
  const completed = steps.filter((step) =>
    NON_BLOCKING_STATUSES.has(step.status),
  ).length;
  const nextStepId =
    !hasPublished && !hasDraft
      ? "business"
      : (steps.find(
          (step) => step.status === "pending" || step.status === "attention",
        )?.id ?? null);

  return { steps, completed, total: 7, nextStepId, completionState };
}
