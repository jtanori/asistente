import { validateClient } from "./config-model";
import type { TenantConfig } from "./config-model";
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

export const ONBOARDING_STEPS: ReadonlyArray<{ id: OnboardingStepId; number: number; title: string }> = [
  { id: "meet", number: 1, title: "Conoce a tu asistente" },
  { id: "teach", number: 2, title: "Enséñale" },
  { id: "communicate", number: 3, title: "Cómo se comunica" },
  { id: "capabilities", number: 4, title: "Qué puede hacer" },
  { id: "connect", number: 5, title: "Conecta WhatsApp" },
  { id: "try", number: 6, title: "Pruébalo" },
  { id: "publish", number: 7, title: "Publicar" },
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

export function onboardingStepTitle(id: OnboardingStepId): string {
  return ONBOARDING_STEPS.find((step) => step.id === id)?.title ?? id;
}

export function deriveOnboardingSteps(input: {
  config: TenantConfig;
  settings: SettingsResponse | null;
  knowledge: KnowledgeItem[];
  health: DashboardHealth | null;
  tryDone: boolean;
}): OnboardingProgress {
  const { config, settings, knowledge, health, tryDone } = input;
  const draftIssues = validateClient(config, "draft");
  const publishIssues = validateClient(config, "publish");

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
          detail: "Nombre, zona horaria e idiomas configurados.",
        }
      : {
          status: "pending",
          detail: "Revisa el nombre del negocio, la zona horaria y los idiomas.",
        },
    teach:
      publishedKnowledge > 0
        ? {
            status: "complete",
            detail: `${publishedKnowledge} pregunta(s) publicada(s).`,
          }
        : draftKnowledge > 0
          ? {
              status: "attention",
              detail: `Tienes ${draftKnowledge} borrador(es) sin publicar; publícalos en Conocimiento.`,
            }
          : {
              status: "pending",
              detail: "Agrega al menos una pregunta frecuente publicada.",
            },
    communicate: assistantReady
      ? {
          status: "complete",
          detail: "Tono, idioma y respuestas automáticas definidos.",
        }
      : {
          status: "pending",
          detail: "Revisa tono, fallback y largo máximo de respuesta.",
        },
    capabilities:
      capabilityDraftIssues.length > 0
        ? {
            status: "pending",
            detail: "Revisa los módulos, traspaso y avisos configurados.",
          }
        : capabilityPublishIssues.length > 0
          ? {
              status: "attention",
              detail: "Revisa las reglas de publicación de traspaso/avisos antes de publicar.",
            }
          : {
              status: "complete",
              detail: "Módulos, traspaso y avisos listos.",
            },
    connect: health?.whatsapp.active
      ? {
          status: "complete",
          detail: "WhatsApp conectado y activo.",
        }
      : !health
        ? {
            status: "pending",
            detail: "Verificando el estado del canal de WhatsApp.",
          }
        : health.whatsapp.configured
          ? {
              status: "attention",
              detail: "El canal de WhatsApp está inactivo; reintenta o consulta a soporte.",
            }
          : {
              status: "attention",
              detail: "Falta configurar el canal de WhatsApp; lo configura el equipo de Wasistant.",
            },
    try: tryDone
      ? {
          status: "complete",
          detail: "Ya probaste el asistente en esta sesión.",
        }
      : {
          status: "pending",
          detail: "Haz una prueba de conversación para ver cómo responde.",
        },
    publish:
      !settings || (settings.published === null && settings.draft === null)
        ? {
            status: "pending",
            detail: "Guarda un borrador y publícalo para activar tu asistente.",
          }
        : settings.draft !== null
          ? {
              status: "attention",
              detail: "Hay cambios en borrador sin publicar.",
            }
          : {
              status: "complete",
              detail: `Configuración publicada${
                settings.publishedVersion ? ` v${settings.publishedVersion}` : ""
              }.`,
            },
  };

  const steps = ONBOARDING_STEPS.map((step) => ({
    ...step,
    ...statuses[step.id],
  }));
  const completed = steps.filter((step) => step.status === "complete").length;
  const nextStepId = steps.find((step) => step.status !== "complete")?.id ?? null;

  return { steps, completed, total: 7, nextStepId };
}
