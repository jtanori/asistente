"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";
import type { MessageKey } from "@/lib/i18n";
import type { ShellHealthStatus } from "@/lib/types";

const COPY_KEYS: Record<
  ShellHealthStatus,
  { labelKey: MessageKey; shortKey: MessageKey; dotClass: string; pillClass: string }
> = {
  operational: {
    labelKey: "health.status.operational",
    shortKey: "health.short.operational",
    dotClass: "bg-success-solid",
    pillClass: "border-success-border bg-success-soft text-success-soft-foreground",
  },
  attention: {
    labelKey: "health.status.attention",
    shortKey: "health.short.attention",
    dotClass: "bg-warning",
    pillClass: "border-warning-border bg-warning-soft text-warning-soft-foreground",
  },
  disconnected: {
    labelKey: "health.status.disconnected",
    shortKey: "health.short.disconnected",
    dotClass: "bg-destructive",
    pillClass: "border-destructive-border bg-destructive-soft text-destructive-soft-foreground",
  },
  unknown: {
    labelKey: "health.status.unknown",
    shortKey: "health.short.unknown",
    dotClass: "bg-muted-foreground",
    pillClass: "border-border bg-card text-muted-foreground",
  },
};

export function ShellHealthIndicator() {
  const { t } = useI18n();
  const { health, loading, status } = useShellHealth();
  const verifying = loading && !health;
  const label = verifying ? t("health.verifying") : t(COPY_KEYS[status].labelKey);
  const short = verifying ? t("health.verifyingShort") : t(COPY_KEYS[status].shortKey);
  const dotClass = verifying ? "bg-muted-foreground" : COPY_KEYS[status].dotClass;
  const pillClass = verifying
    ? "border-border bg-card text-muted-foreground"
    : COPY_KEYS[status].pillClass;
  const ariaLabel = verifying
    ? t("health.aria.verifying")
    : t("health.aria.detail", { label });

  return (
    <Link
      href="/#salud"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-all hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none",
        pillClass,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0 rounded-full", dotClass)}
      />
      <span className="hidden max-w-36 truncate sm:inline">{label}</span>
      <span className="max-w-24 truncate sm:hidden">{short}</span>
    </Link>
  );
}
