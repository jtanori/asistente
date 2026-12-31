"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth, useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { DashboardHealth, HealthReason, HealthStatus } from "@/lib/types";

const STATUS_TONE: Record<HealthStatus, "successSoft" | "warningSoft" | "destructiveSoft"> = {
  operational: "successSoft",
  attention: "warningSoft",
  disconnected: "destructiveSoft",
};

const STATUS_LABEL_KEYS: Record<HealthStatus, MessageKey> = {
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

function whatsappLabel(health: DashboardHealth, t: Translator): string {
  if (health.whatsapp.active) return t("health.card.whatsapp.active");
  if (health.whatsapp.configured) return t("health.card.whatsapp.inactive");
  return t("health.card.whatsapp.none");
}

function reasonText(reason: HealthReason, health: DashboardHealth, t: Translator): string {
  if (reason === "recent_failure" && health.lastAlert?.action) {
    return `${t(REASON_KEYS.recent_failure)} ${health.lastAlert.action}`;
  }
  return t(REASON_KEYS[reason]);
}

function alertDetail(
  health: DashboardHealth,
  timeZone: string,
  locale: string,
  t: Translator,
): string {
  const parts: string[] = [];
  if (health.lastFailureAt) {
    parts.push(
      t("health.card.alertDetail.lastFailure", {
        date: formatDateTime(health.lastFailureAt, timeZone, locale),
      }),
    );
  }
  if (health.lastAlert) {
    parts.push(t("health.card.alertDetail.alert", { reason: health.lastAlert.reason }));
    if (health.lastAlert.errorCode) parts.push(health.lastAlert.errorCode);
  }
  return parts.length > 0 ? parts.join(" · ") : t("health.card.alertDetail.noFailures");
}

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
                {t(STATUS_LABEL_KEYS[health.status])}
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
                <li key={reason}>{reasonText(reason, health, t)}</li>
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
              <dd>{whatsappLabel(health, t)}</dd>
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
                {alertDetail(health, tenantTimezone, locale, t)}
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
