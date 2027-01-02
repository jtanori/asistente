"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth, useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { OperationalStatusBadge } from "@/components/ui/status";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/acme/skeleton";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { DashboardHealth, HealthReason, HealthStatus, SettingsResponse } from "@/lib/types";

export const HEALTH_STATUS_KEYS: Record<HealthStatus, MessageKey> = {
  operational: "health.card.status.operational",
  attention: "health.card.status.attention",
  disconnected: "health.card.status.disconnected",
};

const REASON_KEYS: Record<HealthReason, MessageKey> = {
  database_unavailable: "health.card.reason.database_unavailable",
  channel_missing: "health.card.reason.channel_missing",
  channel_inactive: "health.card.reason.channel_inactive",
  recent_failure: "health.card.reason.recent_failure",
  llm_offline: "health.card.reason.llm_offline",
  pending_handoffs: "health.card.reason.pending_handoffs",
};

const HEALTH_TONE: Record<HealthStatus, "success" | "warning" | "danger"> = {
  operational: "success",
  attention: "warning",
  disconnected: "danger",
};

export function healthReasonText(
  reason: HealthReason,
  health: DashboardHealth,
  t: Translator,
): string {
  if (reason === "recent_failure" && health.lastAlert?.action) {
    return `${t(REASON_KEYS.recent_failure)} ${health.lastAlert.action}`;
  }
  return t(REASON_KEYS[reason]);
}

function whatsappLabel(health: DashboardHealth, t: Translator): string {
  if (health.whatsapp.active) return t("health.card.whatsapp.active");
  if (health.whatsapp.configured) return t("health.card.whatsapp.inactive");
  return t("health.card.whatsapp.none");
}

export function HomeHealthCard() {
  const { locale, t } = useI18n();
  const { health, loading, error, refresh } = useShellHealth();
  const tenantTimezone = useTenantTimezone();
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    api<SettingsResponse>("settings")
      .then((data) => {
        if (active) setPublishedVersion(data.publishedVersion ?? null);
      })
      .catch(() => {
        if (active) setPublishedVersion(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card id="salud" data-slot="home-health-card" className="scroll-mt-6">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle role="heading" aria-level={2} className="text-base">
            {t("home.health.title")}
          </CardTitle>
          {health ? (
            <CardDescription>
              {t("health.card.updatedAt", {
                date: formatDateTime(health.checkedAt, tenantTimezone, locale),
              })}
            </CardDescription>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {health ? (
            <OperationalStatusBadge tone={HEALTH_TONE[health.status]}>
              {t(HEALTH_STATUS_KEYS[health.status])}
            </OperationalStatusBadge>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refresh}
            loading={loading && Boolean(health)}
            disabled={loading && !health}
          >
            {loading ? t("common.refreshing") : t("common.refresh")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!health ? (
          loading ? (
            <div role="status" aria-busy="true" className="grid gap-2">
              <span className="text-sm text-muted-foreground">
                {t("health.card.loading")}
              </span>
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : (
            <Alert variant="destructive">
              <AlertDescription className="flex flex-wrap items-center gap-2">
                <span>{error ?? t("health.card.loadError")}</span>
                <Button type="button" variant="outline" size="sm" onClick={refresh}>
                  {t("common.retry")}
                </Button>
              </AlertDescription>
            </Alert>
          )
        ) : (
          <>
            <dl className="grid gap-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{t("home.health.whatsapp")}</dt>
                <dd className="font-medium">{whatsappLabel(health, t)}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{t("home.health.lastSuccess")}</dt>
                <dd className="font-medium">
                  {health.lastSuccessAt
                    ? formatDateTime(health.lastSuccessAt, tenantTimezone, locale)
                    : t("health.card.noRecentMessages")}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{t("home.health.lastFailure")}</dt>
                <dd className="font-medium">
                  {health.lastFailureAt
                    ? formatDateTime(health.lastFailureAt, tenantTimezone, locale)
                    : t("home.health.noFailures")}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{t("home.health.version")}</dt>
                <dd className="font-medium">
                  {publishedVersion
                    ? `v${formatNumber(publishedVersion, locale)}`
                    : t("home.health.noVersion")}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{t("health.card.pendingHandoffs")}</dt>
                <dd className="font-medium">
                  <Link
                    href="/inbox?owner=handoff_requested"
                    className="text-link underline underline-offset-2"
                  >
                    {t("health.card.waiting", {
                      count: formatNumber(health.pending.handoffs, locale),
                    })}
                  </Link>
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{t("health.card.humanConversations")}</dt>
                <dd className="font-medium">
                  <Link
                    href="/inbox?owner=human_owned"
                    className="text-link underline underline-offset-2"
                  >
                    {t("health.card.attendedByPerson", {
                      count: formatNumber(health.pending.humanOwned, locale),
                    })}
                  </Link>
                </dd>
              </div>
            </dl>
            <div>
              <Link
                href="/settings#estado"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t("home.health.viewStatus")}
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
