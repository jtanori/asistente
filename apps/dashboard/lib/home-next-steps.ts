import type { MessageKey } from "./i18n";
import type { Summary } from "./types";

export type HomeNextStepId =
  | "handoffs"
  | "pendingReservations"
  | "knowledge"
  | "failedMessages"
  | "newLeads";

export interface HomeNextStepLink {
  id: HomeNextStepId;
  href: string;
  titleKey: MessageKey;
  descriptionKey: MessageKey;
  count: number;
}

const MAX_NEXT_STEPS = 4;

export function deriveHomeNextSteps(
  summary: Summary,
  max = MAX_NEXT_STEPS,
): HomeNextStepLink[] {
  const steps: HomeNextStepLink[] = [];
  if (summary.activeHandoffs > 0) {
    steps.push({
      id: "handoffs",
      href: "/inbox?owner=handoff_requested",
      titleKey: "home.nextSteps.handoffs.title",
      descriptionKey: "home.nextSteps.handoffs.description",
      count: summary.activeHandoffs,
    });
  }
  if (summary.pendingReservations > 0) {
    steps.push({
      id: "pendingReservations",
      href: "/leads",
      titleKey: "home.nextSteps.pendingReservations.title",
      descriptionKey: "home.nextSteps.pendingReservations.description",
      count: summary.pendingReservations,
    });
  }
  if (summary.knowledgeGaps > 0 || summary.knowledgeDrafts > 0) {
    steps.push({
      id: "knowledge",
      href: "/knowledge",
      titleKey: "home.nextSteps.knowledge.title",
      descriptionKey: "home.nextSteps.knowledge.description",
      count: summary.knowledgeGaps + summary.knowledgeDrafts,
    });
  }
  if (summary.failedMessages > 0) {
    steps.push({
      id: "failedMessages",
      href: "/settings#estado",
      titleKey: "home.nextSteps.failedMessages.title",
      descriptionKey: "home.nextSteps.failedMessages.description",
      count: summary.failedMessages,
    });
  }
  if (summary.newLeads > 0) {
    steps.push({
      id: "newLeads",
      href: "/leads",
      titleKey: "home.nextSteps.newLeads.title",
      descriptionKey: "home.nextSteps.newLeads.description",
      count: summary.newLeads,
    });
  }
  return steps.slice(0, Math.max(0, max));
}

export function homeNextStepDescription(
  step: HomeNextStepLink,
  t: (key: MessageKey, vars?: Record<string, string | number>) => string,
  summary: Summary,
): string {
  if (step.id === "knowledge") {
    return t(step.descriptionKey, {
      gaps: summary.knowledgeGaps,
      drafts: summary.knowledgeDrafts,
    });
  }
  return t(step.descriptionKey, { count: step.count });
}
