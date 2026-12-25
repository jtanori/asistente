"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { ErrorState, LoadingState } from "@/components/ui";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  deriveOnboardingSteps,
  onboardingStepNumber,
} from "@/lib/onboarding-progress";
import { normalizeLoadedConfig } from "@/lib/config-model";
import type { KnowledgeItem, SettingsResponse } from "@/lib/types";

function tryStorageKey(tenantId: string | undefined, userId: string | undefined): string | null {
  if (!tenantId || !userId) return null;
  return `onboarding.try.${tenantId}.${userId}`;
}

function readTryDone(key: string | null): boolean {
  if (!key || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function OnboardingBanner() {
  const { t } = useI18n();
  const { user } = useAppShell();
  const { health } = useShellHealth();
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback((_reloadKey: number) => {
    let active = true;
    Promise.all([
      api<SettingsResponse>("settings"),
      api<{ items: KnowledgeItem[] }>("knowledge"),
    ])
      .then(([settingsData, knowledgeData]) => {
        if (!active) return;
        setSettings(settingsData);
        setKnowledge(knowledgeData.items);
        setError(false);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(reloadKey), [load, reloadKey]);

  if (loading) {
    return (
      <section className="onboarding-banner" aria-label={t("onboarding.banner.aria")}>
        <LoadingState label={t("onboarding.banner.loading")} />
      </section>
    );
  }

  if (error || !settings) {
    return (
      <section
        className="onboarding-banner onboarding-banner-error"
        aria-label={t("onboarding.banner.aria")}
      >
        <ErrorState
          message={t("onboarding.banner.loadError")}
          onRetry={() => {
            setLoading(true);
            setError(false);
            setReloadKey((value) => value + 1);
          }}
        />
        <Link href="/asistente/onboarding" className="btn btn-secondary">
          {t("onboarding.banner.goTo")}
        </Link>
      </section>
    );
  }

  const fallbackName = user?.tenantName?.trim() || t("common.businessFallback");
  const config = normalizeLoadedConfig(settings.draft ?? settings.published ?? {}, fallbackName);
  const tryDone = readTryDone(tryStorageKey(user?.tenantId, user?.id));
  const progress = deriveOnboardingSteps(
    {
      config,
      settings,
      knowledge,
      health,
      tryDone,
    },
    t,
  );
  const href = progress.nextStepId
    ? `/asistente/onboarding?step=${onboardingStepNumber(progress.nextStepId)}`
    : "/asistente/onboarding";

  if (progress.completed === progress.total) {
    return (
      <section className="onboarding-banner" aria-label={t("onboarding.banner.aria")}>
        <div>
          <p className="flush onboarding-banner-title">
            {t("onboarding.banner.completedTitle")}
          </p>
          <p className="meta flush">{t("onboarding.banner.completedDetail")}</p>
        </div>
        <Link href="/asistente/onboarding" className="btn btn-secondary">
          {t("onboarding.banner.review")}
        </Link>
      </section>
    );
  }

  return (
    <section className="onboarding-banner" aria-label={t("onboarding.banner.aria")}>
      <div>
        <p className="flush onboarding-banner-title">
          {t("onboarding.banner.progress", {
            completed: progress.completed,
            total: progress.total,
          })}
        </p>
        <p className="meta flush">{t("onboarding.banner.hint")}</p>
      </div>
      <Link href={href} className="btn btn-primary">
        {t("onboarding.banner.continue")}
      </Link>
    </section>
  );
}
