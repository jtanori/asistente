"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth, useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { ErrorState, LoadingState } from "@/components/ui";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { DashboardHealth, HealthReason, HealthStatus } from "@/lib/types";

const STATUS_TONE: Record<HealthStatus, string> = {
  operational: "ok",
  attention: "attention",
  disconnected: "danger",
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
    <section id="salud" className="health-card" aria-labelledby="health-card-title">
      <div className="row-between">
        <div>
          <h2 id="health-card-title" className="section-title flush">
            {t("health.card.title")}
          </h2>
          {health ? (
            <p className="health-status-line" aria-live="polite">
              <span className={`badge health-badge-${STATUS_TONE[health.status]}`}>
                {t(STATUS_LABEL_KEYS[health.status])}
              </span>
              <span className="meta">
                {t("health.card.updatedAt", {
                  date: formatDateTime(health.checkedAt, tenantTimezone, locale),
                })}
              </span>
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={refresh}
          disabled={loading}
        >
          {loading ? t("common.refreshing") : t("common.refresh")}
        </button>
      </div>

      {!health ? (
        loading ? (
          <LoadingState label={t("health.card.loading")} />
        ) : (
          <ErrorState message={t("health.card.loadError")} onRetry={refresh} />
        )
      ) : (
        <>
          {health.reasons.length > 0 ? (
            <ul className="health-reasons">
              {health.reasons.map((reason) => (
                <li key={reason}>{reasonText(reason, health, t)}</li>
              ))}
            </ul>
          ) : (
            <p className="meta flush">{t("health.card.noAlerts")}</p>
          )}

          <dl className="health-facts">
            <div>
              <dt>WhatsApp</dt>
              <dd>{whatsappLabel(health, t)}</dd>
            </div>
            <div>
              <dt>LLM</dt>
              <dd>
                {health.llm.mode === "live"
                  ? t("health.card.llm.live")
                  : t("health.card.llm.offline")}
              </dd>
            </div>
            <div>
              <dt>{t("health.card.pendingHandoffs")}</dt>
              <dd>
                <Link href="/inbox?owner=handoff_requested">
                  {t("health.card.waiting", {
                    count: formatNumber(health.pending.handoffs, locale),
                  })}
                </Link>
              </dd>
            </div>
            <div>
              <dt>{t("health.card.humanConversations")}</dt>
              <dd>
                <Link href="/inbox?owner=human_owned">
                  {t("health.card.attendedByPerson", {
                    count: formatNumber(health.pending.humanOwned, locale),
                  })}
                </Link>
              </dd>
            </div>
            <div>
              <dt>{t("health.card.lastSuccess")}</dt>
              <dd>
                {health.lastSuccessAt
                  ? formatDateTime(health.lastSuccessAt, tenantTimezone, locale)
                  : t("health.card.noRecentMessages")}
              </dd>
            </div>
            <div>
              <dt>{t("health.card.lastFailure")}</dt>
              <dd>
                {alertDetail(health, tenantTimezone, locale, t)}
                {health.lastAlert ? historicalSuffix : ""}
              </dd>
            </div>
          </dl>

          {health.lastAlert ? (
            <div className="health-alert-detail">
              <p className="meta flush">
                {t("health.card.lastAlertTitle")}
                {historicalSuffix}:
              </p>
              <p className="flush">
                {health.lastAlert.reason}
                {health.lastAlert.errorCode ? ` · ${health.lastAlert.errorCode}` : ""} ·{" "}
                {formatDateTime(health.lastAlert.occurredAt, tenantTimezone, locale)}
              </p>
              {health.lastAlert.action ? (
                <p className="meta flush">
                  {t("health.card.suggestedAction", { action: health.lastAlert.action })}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
