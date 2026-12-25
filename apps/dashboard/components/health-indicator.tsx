"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";
import type { ShellHealthStatus } from "@/lib/types";

const COPY_KEYS: Record<
  ShellHealthStatus,
  { labelKey: MessageKey; shortKey: MessageKey; tone: "ok" | "attention" | "danger" | "unknown" }
> = {
  operational: { labelKey: "health.status.operational", shortKey: "health.short.operational", tone: "ok" },
  attention: { labelKey: "health.status.attention", shortKey: "health.short.attention", tone: "attention" },
  disconnected: { labelKey: "health.status.disconnected", shortKey: "health.short.disconnected", tone: "danger" },
  unknown: { labelKey: "health.status.unknown", shortKey: "health.short.unknown", tone: "unknown" },
};

export function HealthIndicator() {
  const { t } = useI18n();
  const { health, loading, status } = useShellHealth();
  const verifying = loading && !health;
  const label = verifying ? t("health.verifying") : t(COPY_KEYS[status].labelKey);
  const short = verifying ? t("health.verifyingShort") : t(COPY_KEYS[status].shortKey);
  const tone = verifying ? ("unknown" as const) : COPY_KEYS[status].tone;
  const ariaLabel = verifying
    ? t("health.aria.verifying")
    : t("health.aria.detail", { label });

  return (
    <Link
      href="/asistente?tab=resumen#salud"
      className={`health-indicator health-${tone}`}
      aria-label={ariaLabel}
    >
      <span className={`health-dot health-dot-${tone}`} aria-hidden="true" />
      <span className="health-label health-label-long">{label}</span>
      <span className="health-label health-label-short">{short}</span>
    </Link>
  );
}
