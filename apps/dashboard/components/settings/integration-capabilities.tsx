"use client";

import { useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TenantConfig } from "@/lib/config-model";
import { whatsappHealthLabel } from "@/lib/health";

/**
 * Read-only capability/status surface for Settings > Integraciones. It only
 * reflects real health/config state and never renders simulated connect
 * actions for unsupported providers.
 */
export function IntegrationCapabilities({ config }: { config: TenantConfig }) {
  const { t } = useI18n();
  const { health, loading, error, refresh } = useShellHealth();

  const whatsappLabel = health ? whatsappHealthLabel(health, t) : null;
  const whatsappNextKey = health?.whatsapp.active
    ? "settings.capabilities.whatsapp.nextActive"
    : health?.whatsapp.configured
      ? "settings.capabilities.whatsapp.nextInactive"
      : "settings.capabilities.whatsapp.nextNotConfigured";
  const whatsappTone = health?.whatsapp.active
    ? "successSoft"
    : health?.whatsapp.configured
      ? "warningSoft"
      : "outline";

  const webhookRows = [
    {
      key: "handoff",
      label: t("settings.capabilities.webhook.handoff"),
      description: t("settings.capabilities.webhook.handoffHelp"),
      configured: Boolean(config.handoff.notifyWebhookUrl?.trim()),
    },
    {
      key: "lead",
      label: t("settings.capabilities.webhook.lead"),
      description: t("settings.capabilities.webhook.leadHelp"),
      configured: Boolean(config.notifications.leadWebhookUrl?.trim()),
    },
    {
      key: "alert",
      label: t("settings.capabilities.webhook.alert"),
      description: t("settings.capabilities.webhook.alertHelp"),
      configured: Boolean(config.notifications.alertWebhookUrl?.trim()),
    },
  ] as const;

  return (
    <section
      data-slot="integration-capabilities"
      aria-label={t("settings.capabilities.title")}
      className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4"
    >
      <div className="grid gap-1">
        <h3 className="text-sm font-semibold text-foreground">
          {t("settings.capabilities.title")}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t("settings.capabilities.description")}
        </p>
      </div>

      <div
        data-slot="capability-whatsapp"
        className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-background p-3"
      >
        <div className="grid min-w-0 gap-0.5">
          <p className="text-sm font-medium text-foreground">
            {t("settings.capabilities.whatsapp.title")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("settings.capabilities.whatsapp.description")}
          </p>
          {health ? (
            <p className="text-xs text-muted-foreground">
              {t(whatsappNextKey)}
            </p>
          ) : null}
        </div>
        {health && whatsappLabel ? (
          <Badge variant={whatsappTone} className="rounded-md">{whatsappLabel}</Badge>
        ) : loading ? (
          <p role="status" aria-busy="true" className="text-xs text-muted-foreground">
            {t("health.card.loading")}
          </p>
        ) : (
          <div
            role="alert"
            className="grid justify-items-end gap-1 text-right text-xs text-foreground"
          >
            <p>{error ?? t("health.card.loadError")}</p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refresh}
            >
              {t("common.retry")}
            </Button>
          </div>
        )}
      </div>

      <div
        data-slot="capability-webhooks"
        className="grid gap-2 rounded-lg border border-border bg-background p-3"
      >
        <div className="grid gap-0.5">
          <p className="text-sm font-medium text-foreground">
            {t("settings.capabilities.webhooks.title")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("settings.capabilities.webhooks.description")}
          </p>
        </div>
        <ul className="grid gap-1.5">
          {webhookRows.map((row) => (
            <li
              key={row.key}
              className="flex flex-wrap items-start justify-between gap-2 text-xs"
            >
              <div className="grid min-w-0 gap-0.5">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="text-[11px] text-muted-foreground">
                  {row.description}
                </span>
              </div>
              <Badge variant={row.configured ? "successSoft" : "outline"} className="rounded-md">
                {row.configured
                  ? t("settings.capabilities.configured")
                  : t("settings.capabilities.notConfigured")}
              </Badge>
            </li>
          ))}
        </ul>
      </div>

      <div data-slot="capability-future" className="grid gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {t("settings.capabilities.futureTitle")}
        </p>
        {[
          {
            key: "calendar",
            title: t("settings.capabilities.calendar.title"),
            description: t("settings.capabilities.calendar.description"),
          },
          {
            key: "payments",
            title: t("settings.capabilities.payments.title"),
            description: t("settings.capabilities.payments.description"),
          },
        ].map((item) => (
          <div
            key={item.key}
            data-slot={`capability-future-${item.key}`}
            aria-disabled="true"
            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-dashed border-border bg-background/50 p-3 opacity-70"
          >
            <div className="grid min-w-0 gap-0.5">
              <p className="text-sm font-medium text-foreground">{item.title}</p>
              <p className="text-xs text-muted-foreground">{item.description}</p>
            </div>
            <Badge variant="outline">
              {t("settings.capabilities.comingSoon")}
            </Badge>
          </div>
        ))}
      </div>
    </section>
  );
}
