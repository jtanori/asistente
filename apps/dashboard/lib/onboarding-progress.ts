import { validateClient } from "./config-model";
import type { TenantConfig } from "./config-model";
import type { MessageKey, Translator } from "./i18n";
import type { DashboardHealth, KnowledgeItem, SettingsResponse } from "./types";

export type OnboardingStepId =
  | "meet"
  | "teach"
  | "communicate"
  | "capabilities"
  | "connect"
  | "try"
  | "publish";

export type OnboardingStepStatus = "complete" | "pending" | "attention";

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
}

export const ONBOARDING_STEPS: ReadonlyArray<{
  id: OnboardingStepId;
  number: number;
  titleKey: MessageKey;
}> = [
  { id: "meet", number: 1, titleKey: "onboarding.steps.meet" },
  { id: "teach", number: 2, titleKey: "onboarding.steps.teach" },
  { id: "communicate", number: 3, titleKey: "onboarding.steps.communicate" },
  { id: "capabilities", number: 4, titleKey: "onboarding.steps.capabilities" },
  { id: "connect", number: 5, titleKey: "onboarding.steps.connect" },
  { id: "try", number: 6, titleKey: "onboarding.steps.try" },
  { id: "publish", number: 7, titleKey: "onboarding.steps.publish" },
];

export function onboardingStepIdFromNumber(value: string | null | undefined): OnboardingStepId | null {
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
  const assistantReady = !draftIssues.some((issue) =>
    issue.path.startsWith("assistant."),
  );
  const capabilityDraftIssues = draftIssues.filter(
    (issue) =>
      issue.path.startsWith("modules.") ||
      issue.path.startsWith("lead.") ||
      issue.path.startsWith("handoff.") ||
      issue.path.startsWith("notifications."),
  );
  const capabilityPublishIssues = publishIssues.filter(
    (issue) =>
      issue.path.startsWith("modules.") ||
      issue.path.startsWith("lead.") ||
      issue.path.startsWith("handoff.") ||
      issue.path.startsWith("notifications.") ||
      issue.path === "assistant.fallback",
  );

  const publishedKnowledge = knowledge.filter((item) => item.status === "published").length;
  const draftKnowledge = knowledge.filter((item) => item.status === "draft").length;

  const statuses: Record<
    OnboardingStepId,
    { status: OnboardingStepStatus; detail: string }
  > = {
    meet: businessReady
      ? {
          status: "complete",
          detail: t("onboarding.detail.meetComplete"),
        }
      : {
          status: "pending",
          detail: t("onboarding.detail.meetPending"),
        },
    teach:
      publishedKnowledge > 0
        ? {
            status: "complete",
            detail: t("onboarding.detail.teachPublished", {
              count: publishedKnowledge,
            }),
          }
        : draftKnowledge > 0
          ? {
              status: "attention",
              detail: t("onboarding.detail.teachDrafts", {
                count: draftKnowledge,
              }),
            }
          : {
              status: "pending",
              detail: t("onboarding.detail.teachPending"),
            },
    communicate: assistantReady
      ? {
          status: "complete",
          detail: t("onboarding.detail.communicateComplete"),
        }
      : {
          status: "pending",
          detail: t("onboarding.detail.communicatePending"),
        },
    capabilities:
      capabilityDraftIssues.length > 0
        ? {
            status: "pending",
            detail: t("onboarding.detail.capabilitiesReviewModules"),
          }
        : capabilityPublishIssues.length > 0
          ? {
              status: "attention",
              detail: t("onboarding.detail.capabilitiesReviewRules"),
            }
          : {
              status: "complete",
              detail: t("onboarding.detail.capabilitiesComplete"),
            },
    connect: health?.whatsapp.active
      ? {
          status: "complete",
          detail: t("onboarding.detail.connectComplete"),
        }
      : !health
        ? {
            status: "pending",
            detail: t("onboarding.detail.connectChecking"),
          }
        : health.whatsapp.configured
          ? {
              status: "attention",
              detail: t("onboarding.detail.connectInactive"),
            }
          : {
              status: "attention",
              detail: t("onboarding.detail.connectMissing"),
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
    publish:
      !settings || (settings.published === null && settings.draft === null)
        ? {
            status: "pending",
            detail: t("onboarding.detail.publishPending"),
          }
        : settings.draft !== null
          ? {
              status: "attention",
              detail: t("onboarding.detail.publishDraft"),
            }
          : {
              status: "complete",
              detail: t("onboarding.detail.publishComplete", {
                version: settings.publishedVersion
                  ? ` v${settings.publishedVersion}`
                  : "",
              }),
            },
  };

  const steps = ONBOARDING_STEPS.map((step) => ({
    id: step.id,
    number: step.number,
    title: t(step.titleKey),
    ...statuses[step.id],
  }));
  const completed = steps.filter((step) => step.status === "complete").length;
  const nextStepId = steps.find((step) => step.status !== "complete")?.id ?? null;

  return { steps, completed, total: 7, nextStepId };
}
