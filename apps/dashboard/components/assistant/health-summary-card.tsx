"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth, useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/format";
import {
  HEALTH_STATUS_LABEL_KEYS,
  healthAlertDetail,
  healthReasonText,
  whatsappHealthLabel,
} from "@/lib/health";
import type { HealthStatus } from "@/lib/types";

const STATUS_TONE: Record<HealthStatus, "successSoft" | "warningSoft" | "destructiveSoft"> = {
  operational: "successSoft",
  attention: "warningSoft",
  disconnected: "destructiveSoft",
};

export function HealthSummaryCard() {
  const { locale, t } = useI18n();
  const { health, loading, refresh } = useShellHealth();
  const tenantTimezone = useTenantTimezone();
  const historicalSuffix = health?.reasons.includes("recent_failure")
    ? ""
    : t("health.card.historicalSuffix");

  return (
    <section id="salud" className="grid gap-4" aria-labelledby="health-card-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 id="health-card-title" className="text-base font-semibold">
            {t("health.card.title")}
          </h2>
          {health ? (
            <p className="flex flex-wrap items-center gap-2" aria-live="polite">
              <Badge variant={STATUS_TONE[health.status]} className="rounded-md">
                {t(HEALTH_STATUS_LABEL_KEYS[health.status])}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {t("health.card.updatedAt", {
                  date: formatDateTime(health.checkedAt, tenantTimezone, locale),
                })}
              </span>
            </p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={refresh}
          disabled={loading}
        >
          {loading ? t("common.refreshing") : t("common.refresh")}
        </Button>
      </div>

      {!health ? (
        loading ? (
          <p role="status" aria-busy="true" className="text-sm text-muted-foreground">
            {t("health.card.loading")}
          </p>
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{t("health.card.loadError")}</AlertDescription>
          </Alert>
        )
      ) : (
        <>
          {health.reasons.length > 0 ? (
            <ul className="grid list-disc gap-1 pl-5 text-sm">
              {health.reasons.map((reason) => (
                <li key={reason}>{healthReasonText(reason, health, t)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t("health.card.noAlerts")}
            </p>
          )}

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">WhatsApp</dt>
              <dd>{whatsappHealthLabel(health, t)}</dd>
            </div>
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">LLM</dt>
              <dd>
                {health.llm.mode === "live"
                  ? t("health.card.llm.live")
                  : t("health.card.llm.offline")}
              </dd>
            </div>
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">{t("health.card.pendingHandoffs")}</dt>
              <dd>
                <Link
                  href="/inbox?owner=handoff_requested"
                  className="text-primary underline underline-offset-2"
                >
                  {t("health.card.waiting", {
                    count: formatNumber(health.pending.handoffs, locale),
                  })}
                </Link>
              </dd>
            </div>
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">{t("health.card.humanConversations")}</dt>
              <dd>
                <Link
                  href="/inbox?owner=human_owned"
                  className="text-primary underline underline-offset-2"
                >
                  {t("health.card.attendedByPerson", {
                    count: formatNumber(health.pending.humanOwned, locale),
                  })}
                </Link>
              </dd>
            </div>
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">{t("health.card.lastSuccess")}</dt>
              <dd>
                {health.lastSuccessAt
                  ? formatDateTime(health.lastSuccessAt, tenantTimezone, locale)
                  : t("health.card.noRecentMessages")}
              </dd>
            </div>
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">{t("health.card.lastFailure")}</dt>
              <dd>
                {healthAlertDetail(health, tenantTimezone, locale, t)}
                {health.lastAlert ? historicalSuffix : ""}
              </dd>
            </div>
          </dl>

          {health.lastAlert ? (
            <Alert variant="warning">
              <AlertTitle>
                {t("health.card.lastAlertTitle")}
                {historicalSuffix}:
              </AlertTitle>
              <AlertDescription className="grid gap-1">
                <p className="text-foreground">
                  {health.lastAlert.reason}
                  {health.lastAlert.errorCode ? ` · ${health.lastAlert.errorCode}` : ""} ·{" "}
                  {formatDateTime(health.lastAlert.occurredAt, tenantTimezone, locale)}
                </p>
                {health.lastAlert.action ? (
                  <p>
                    {t("health.card.suggestedAction", { action: health.lastAlert.action })}
                  </p>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}
        </>
      )}
    </section>
  );
}
