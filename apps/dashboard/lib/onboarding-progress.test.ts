import { describe, expect, it } from "vitest";
import { defaultConfig } from "./config-model";
import { createTranslator } from "./i18n";
import {
  ONBOARDING_STEPS,
  deriveOnboardingCompletionState,
  deriveOnboardingSteps,
  onboardingStepIdFromNumber,
  onboardingStepNumber,
} from "./onboarding-progress";
import type { DashboardHealth, KnowledgeItem, SettingsResponse } from "./types";

const t = createTranslator("es");

const HEALTH_ACTIVE: DashboardHealth = {
  checkedAt: "2026-12-27T12:00:00.000Z",
  status: "operational",
  reasons: [],
  database: { ok: true },
  whatsapp: { configured: true, active: true },
  llm: { mode: "live" },
  pending: { handoffs: 0, humanOwned: 0 },
  lastSuccessAt: null,
  lastFailureAt: null,
  lastAlert: null,
};

const HEALTH_INACTIVE: DashboardHealth = {
  ...HEALTH_ACTIVE,
  status: "disconnected",
  reasons: ["channel_inactive"],
  whatsapp: { configured: true, active: false },
};

const KNOWLEDGE_PUBLISHED: KnowledgeItem[] = [
  {
    id: "kn-1",
    locale: "es",
    category: "General",
    question: "¿A qué hora abren?",
    answer: "Abrimos de martes a domingo.",
    status: "published",
    updatedAt: "2026-12-27T12:00:00.000Z",
  },
];

function settingsWith(input: {
  published?: Record<string, unknown> | null;
  draft?: Record<string, unknown> | null;
}): SettingsResponse {
  return {
    published: input.published ?? null,
    publishedVersion: input.published ? 1 : null,
    draft: input.draft ?? null,
    draftVersion: input.draft ? 2 : null,
  };
}

describe("onboarding step contract", () => {
  it("defines the seven restaurant-first steps in order", () => {
    expect(ONBOARDING_STEPS.map((step) => step.id)).toEqual([
      "business",
      "schedule",
      "menu",
      "knowledge",
      "behavior",
      "try",
      "review",
    ]);
    expect(ONBOARDING_STEPS.map((step) => step.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(ONBOARDING_STEPS.map((step) => t(step.titleKey))).toEqual([
      "Tu negocio",
      "Horarios y reglas",
      "Tu menú",
      "Revisa lo que sabe",
      "Cómo responderá",
      "Pruébalo",
      "Revisa, conecta y publica",
    ]);
  });

  it("maps valid step query values and rejects invalid ones", () => {
    expect(onboardingStepIdFromNumber("1")).toBe("business");
    expect(onboardingStepIdFromNumber("7")).toBe("review");
    expect(onboardingStepIdFromNumber("0")).toBeNull();
    expect(onboardingStepIdFromNumber("8")).toBeNull();
    expect(onboardingStepIdFromNumber("abc")).toBeNull();
    expect(onboardingStepIdFromNumber(null)).toBeNull();
    for (const step of ONBOARDING_STEPS) {
      expect(onboardingStepNumber(step.id)).toBe(step.number);
    }
  });
});

describe("onboarding completion states", () => {
  const config = defaultConfig("Casa Prueba");

  it("derives live only from a published config and active WhatsApp", () => {
    const settings = settingsWith({ published: config });
    expect(
      deriveOnboardingCompletionState({ settings, health: HEALTH_ACTIVE }),
    ).toBe("live");
    expect(
      deriveOnboardingCompletionState({ settings, health: HEALTH_INACTIVE }),
    ).toBe("ready_not_connected");
    expect(
      deriveOnboardingCompletionState({ settings, health: null }),
    ).toBe("ready_not_connected");
  });

  it("derives ready-not-connected when the published assistant is disabled", () => {
    const published = structuredClone(config) as Record<string, unknown>;
    published.assistant = {
      ...(published.assistant as Record<string, unknown>),
      enabled: false,
    };
    expect(
      deriveOnboardingCompletionState({
        settings: settingsWith({ published }),
        health: HEALTH_ACTIVE,
      }),
    ).toBe("ready_not_connected");
  });

  it("derives saved-incomplete when nothing is published", () => {
    expect(
      deriveOnboardingCompletionState({
        settings: settingsWith({ draft: config }),
        health: HEALTH_ACTIVE,
      }),
    ).toBe("saved_incomplete");
    expect(
      deriveOnboardingCompletionState({ settings: null, health: HEALTH_ACTIVE }),
    ).toBe("saved_incomplete");
  });
});

describe("deriveOnboardingSteps", () => {
  it("keeps unsupported steps non-blocking and starts a fresh tenant at step 1", () => {
    const config = defaultConfig("Casa Prueba");
    const progress = deriveOnboardingSteps(
      {
        config,
        settings: settingsWith({}),
        knowledge: [],
        health: HEALTH_ACTIVE,
        tryDone: false,
      },
      t,
    );

    expect(progress.steps.find((step) => step.id === "schedule")?.status).toBe(
      "unavailable",
    );
    expect(progress.steps.find((step) => step.id === "menu")?.status).toBe(
      "optional",
    );
    expect(progress.nextStepId).toBe("business");
    expect(progress.completionState).toBe("saved_incomplete");
    expect(progress.completed).toBe(4);
  });

  it("resumes at the first pending active step and counts optional/unavailable steps", () => {
    const config = defaultConfig("Casa Prueba");
    const settings = settingsWith({ published: config });
    const progress = deriveOnboardingSteps(
      {
        config,
        settings,
        knowledge: KNOWLEDGE_PUBLISHED,
        health: HEALTH_ACTIVE,
        tryDone: false,
      },
      t,
    );

    expect(progress.steps.find((step) => step.id === "review")?.status).toBe(
      "complete",
    );
    expect(progress.steps.find((step) => step.id === "try")?.status).toBe(
      "pending",
    );
    expect(progress.completed).toBe(6);
    expect(progress.nextStepId).toBe("try");
    expect(progress.completionState).toBe("live");
  });

  it("keeps review in attention until WhatsApp is active", () => {
    const config = defaultConfig("Casa Prueba");
    const settings = settingsWith({ published: config });
    const progress = deriveOnboardingSteps(
      {
        config,
        settings,
        knowledge: KNOWLEDGE_PUBLISHED,
        health: HEALTH_INACTIVE,
        tryDone: true,
      },
      t,
    );

    expect(progress.steps.find((step) => step.id === "review")?.status).toBe(
      "attention",
    );
    expect(progress.nextStepId).toBe("review");
    expect(progress.completionState).toBe("ready_not_connected");
    expect(progress.completed).toBe(6);
  });

  it("keeps unpublished drafts visible in review progress even when live", () => {
    const config = defaultConfig("Casa Prueba");
    const draft = structuredClone(config);
    draft.assistant.tone = "formal";
    const progress = deriveOnboardingSteps(
      {
        config: draft,
        settings: settingsWith({ published: config, draft }),
        knowledge: KNOWLEDGE_PUBLISHED,
        health: HEALTH_ACTIVE,
        tryDone: true,
      },
      t,
    );

    expect(progress.steps.find((step) => step.id === "review")?.status).toBe(
      "attention",
    );
    expect(progress.nextStepId).toBe("review");
    expect(progress.completionState).toBe("live");
    expect(progress.completed).toBe(6);
  });

  it("flags saved drafts without publication and draft-only knowledge", () => {
    const config = defaultConfig("Casa Prueba");
    const progress = deriveOnboardingSteps(
      {
        config,
        settings: settingsWith({ draft: config }),
        knowledge: [
          {
            ...(KNOWLEDGE_PUBLISHED[0] as KnowledgeItem),
            status: "draft",
          },
        ],
        health: HEALTH_ACTIVE,
        tryDone: true,
      },
      t,
    );

    expect(progress.steps.find((step) => step.id === "knowledge")?.status).toBe(
      "attention",
    );
    expect(progress.steps.find((step) => step.id === "review")?.status).toBe(
      "attention",
    );
    expect(progress.nextStepId).toBe("knowledge");
    expect(progress.completionState).toBe("saved_incomplete");
  });
});
