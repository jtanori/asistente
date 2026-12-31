import { formatDateTime } from "@/lib/format";
import type { MessageKey, Translator } from "@/lib/i18n";
import type {
  DashboardHealth,
  HealthReason,
  HealthStatus,
} from "@/lib/types";

export const HEALTH_STATUS_LABEL_KEYS: Record<HealthStatus, MessageKey> = {
  operational: "health.card.status.operational",
  attention: "health.card.status.attention",
  disconnected: "health.card.status.disconnected",
};

export const HEALTH_REASON_KEYS: Record<HealthReason, MessageKey> = {
  database_unavailable: "health.card.reason.database_unavailable",
  channel_missing: "health.card.reason.channel_missing",
  channel_inactive: "health.card.reason.channel_inactive",
  recent_failure: "health.card.reason.recent_failure",
  llm_offline: "health.card.reason.llm_offline",
  pending_handoffs: "health.card.reason.pending_handoffs",
};

export function whatsappHealthLabel(
  health: DashboardHealth,
  t: Translator,
): string {
  if (health.whatsapp.active) return t("health.card.whatsapp.active");
  if (health.whatsapp.configured) return t("health.card.whatsapp.inactive");
  return t("health.card.whatsapp.none");
}

export function healthReasonText(
  reason: HealthReason,
  health: DashboardHealth,
  t: Translator,
): string {
  const key = HEALTH_REASON_KEYS[reason];
  if (reason === "recent_failure" && health.lastAlert?.action) {
    return `${t(key)} ${health.lastAlert.action}`;
  }
  return t(key);
}

export function healthAlertDetail(
  health: DashboardHealth,
  timeZone: string | undefined,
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
    parts.push(
      t("health.card.alertDetail.alert", { reason: health.lastAlert.reason }),
    );
    if (health.lastAlert.errorCode) parts.push(health.lastAlert.errorCode);
  }
  return parts.length > 0
    ? parts.join(" · ")
    : t("health.card.alertDetail.noFailures");
}
