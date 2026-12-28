"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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

export function OnboardingBanner({ variant = "legacy" }: { variant?: "legacy" | "acme" }) {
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

  const retryBanner = () => {
    setLoading(true);
    setError(false);
    setReloadKey((value) => value + 1);
  };

  if (loading) {
    if (variant === "acme") {
      return (
        <Card data-slot="home-onboarding-card">
          <CardContent className="p-4">
            <p role="status" className="text-sm text-muted-foreground">
              {t("onboarding.banner.loading")}
            </p>
          </CardContent>
        </Card>
      );
    }
    return (
      <section className="onboarding-banner" aria-label={t("onboarding.banner.aria")}>
        <LoadingState label={t("onboarding.banner.loading")} />
      </section>
    );
  }

  if (error || !settings) {
    if (variant === "acme") {
      return (
        <Alert variant="destructive">
          <AlertTitle>{t("onboarding.banner.loadError")}</AlertTitle>
          <AlertDescription className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={retryBanner}>
              {t("common.retry")}
            </Button>
            <Link
              href="/onboarding"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("onboarding.banner.goTo")}
            </Link>
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <section
        className="onboarding-banner onboarding-banner-error"
        aria-label={t("onboarding.banner.aria")}
      >
        <ErrorState
          message={t("onboarding.banner.loadError")}
          onRetry={retryBanner}
        />
        <Link href="/onboarding" className="btn btn-secondary">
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
    ? `/onboarding?step=${onboardingStepNumber(progress.nextStepId)}`
    : "/onboarding";

  if (variant === "acme") {
    if (progress.completed === progress.total) {
      return (
        <Card data-slot="home-onboarding-card">
          <CardHeader>
            <CardTitle role="heading" aria-level={2} className="text-base">
              {t("onboarding.banner.completedTitle")}
            </CardTitle>
            <CardDescription>{t("onboarding.banner.completedDetail")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/onboarding"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("onboarding.banner.review")}
            </Link>
          </CardContent>
        </Card>
      );
    }
    return (
      <Card data-slot="home-onboarding-card">
        <CardHeader>
          <CardTitle role="heading" aria-level={2} className="text-base">
            {t("onboarding.banner.progress", {
              completed: progress.completed,
              total: progress.total,
            })}
          </CardTitle>
          <CardDescription>{t("onboarding.banner.hint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={href} className={buttonVariants({ variant: "default", size: "sm" })}>
            {t("onboarding.banner.continue")}
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (progress.completed === progress.total) {
    return (
      <section className="onboarding-banner" aria-label={t("onboarding.banner.aria")}>
        <div>
          <p className="flush onboarding-banner-title">
            {t("onboarding.banner.completedTitle")}
          </p>
          <p className="meta flush">{t("onboarding.banner.completedDetail")}</p>
        </div>
        <Link href="/onboarding" className="btn btn-secondary">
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
