"use client";

import { useEffect, useRef } from "react";
import {
  useShellHealth,
  useTenantTimezone,
} from "@/components/app-shell-provider";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useI18n } from "@/components/i18n-provider";
import {
  OnboardingErrorState,
  OnboardingErrorSummary,
  OnboardingLoading,
} from "@/components/onboarding/onboarding-ui";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { HelpTip } from "@/components/help/help-tip";
import { LockedSafetyRules } from "./locked-safety-rules";
import { useTenantConfigDraft } from "@/components/settings/use-tenant-config";
import { getVerticalPack } from "@ab/config";
import {
  isHandoffWebhookMissing,
  issueLabel,
  setAssistantFallback,
  setHandoffEnabled,
  setModuleEnabled,
  type AssistantFallback,
  type AssistantTone,
  type LeadField,
  type TenantConfig,
} from "@/lib/config-model";
import { ASSISTANT_TABS, type AssistantTab } from "@/lib/assistant-tabs";
import { formatDateTime, formatNumber } from "@/lib/format";
import {
  HEALTH_STATUS_LABEL_KEYS,
  healthAlertDetail,
  healthReasonText,
  whatsappHealthLabel,
} from "@/lib/health";
import {
  listLeadFieldGuidance,
  recommendedLeadFieldsSummary,
} from "@/lib/lead-field-guidance";
import type { MessageKey } from "@/lib/i18n";
import type { HealthStatus } from "@/lib/types";

const HEALTH_STATUS_BADGE_VARIANT: Record<
  HealthStatus,
  "successSoft" | "warningSoft" | "destructiveSoft"
> = {
  operational: "successSoft",
  attention: "warningSoft",
  disconnected: "destructiveSoft",
};

const TONE_OPTIONS: Array<{ value: AssistantTone; labelKey: MessageKey }> = [
  { value: "friendly", labelKey: "config.tone.friendly" },
  { value: "formal", labelKey: "config.tone.formal" },
  { value: "concise", labelKey: "config.tone.concise" },
];

const FALLBACK_OPTIONS: Array<{ value: AssistantFallback; labelKey: MessageKey }> = [
  { value: "human_handoff", labelKey: "config.fallback.humanHandoff" },
  { value: "polite_decline", labelKey: "config.fallback.politeDecline" },
];

const SUPPORTED_MODULE_OPTIONS: Array<{
  key: keyof TenantConfig["modules"];
  labelKey: MessageKey;
}> = [
  { key: "faq", labelKey: "config.module.faq" },
  { key: "leadCapture", labelKey: "config.module.leadCapture" },
  { key: "humanHandoff", labelKey: "config.module.humanHandoff" },
];



export function AssistantConfig({
  activeTab,
  onTabChange,
}: {
  activeTab: AssistantTab;
  onTabChange: (tab: AssistantTab) => void;
}) {
  const { locale, t } = useI18n();
  const {
    health,
    loading: healthLoading,
    refresh: refreshHealth,
  } = useShellHealth();
  const tenantTimezone = useTenantTimezone();
  const {
    settings,
    config,
    issues,
    notice,
    error,
    loading,
    pending,
    dirty,
    disabled,
    errorFor,
    updateConfig,
    retrySettings,
    save,
  } = useTenantConfigDraft();
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (issues.length > 0) errorSummaryRef.current?.focus();
  }, [issues]);

  if (error && !config) {
    return <OnboardingErrorState message={error} onRetry={retrySettings} />;
  }

  if (!config) {
    return <OnboardingLoading label={loading ? t("settings.loading") : t("settings.empty")} />;
  }

  function toggleLeadField(field: LeadField, checked: boolean) {
    updateConfig((draft) => {
      const current = draft.lead.requiredFields;
      if (checked) {
        if (!current.includes(field)) draft.lead.requiredFields = [...current, field];
      } else {
        draft.lead.requiredFields = current.filter((value) => value !== field);
      }
    });
  }

  const leadPack = getVerticalPack(config.business.verticalId);
  const leadFieldGuidance = listLeadFieldGuidance(
    config.business.verticalId,
    locale,
    t,
  );
  const recommendedSummary = recommendedLeadFieldsSummary(
    config.business.verticalId,
    locale,
    t,
  );

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">{t("settings.description")}</p>
          <div className="flex flex-wrap items-center gap-2" aria-live="polite">
            {settings?.publishedVersion ? (
              <Badge variant="successSoft" className="rounded-md">
                {t("settings.status.publishedVersion", {
                  version: settings.publishedVersion,
                })}
              </Badge>
            ) : (
              <Badge variant="secondary">{t("settings.status.unpublished")}</Badge>
            )}
            {settings?.draftVersion ? (
              <Badge variant="warningSoft" className="rounded-md">
                {t("settings.status.draftVersion", {
                  version: settings.draftVersion,
                })}
              </Badge>
            ) : null}
            {dirty ? <Badge variant="warningSoft" className="rounded-md">{t("settings.status.unsaved")}</Badge> : null}
          </div>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <OnboardingErrorSummary
        ref={errorSummaryRef}
        issues={issues}
        title={t("settings.issues.title")}
        ariaLabel={t("settings.issues.aria")}
        formatIssue={(issue) => issueLabel(issue, t)}
      />

      <Tabs
        value={activeTab}
        className="min-w-0"
        onValueChange={(value) => onTabChange(value as AssistantTab)}
      >
        <TabsList
          variant="underline"
          className="w-full max-w-full overflow-x-auto"
          aria-label={t("assistant.tabs.label")}
        >
          {ASSISTANT_TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.id === "reservas" &&
              config.business.verticalId !== "generic" &&
              config.business.verticalId !== "restaurant"
                ? getVerticalPack(config.business.verticalId).vocabulary.leads[
                    locale
                  ]
                : t(tab.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="personalidad">
          <Card className="min-w-0">
            <CardContent className="grid min-w-0 gap-4 pt-6">
          <HelpTip
            label={t("assistant.help.personality.label")}
            title={t("assistant.help.personality.title")}
            moreHref="/help#assistant"
          >
            {t("assistant.help.personality.body")}
          </HelpTip>
              <div className="grid gap-2">
                <label
                  htmlFor="assistant-enabled"
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <Checkbox
                    id="assistant-enabled"
                    checked={config.assistant.enabled}
                    disabled={disabled}
                    onCheckedChange={(value) => {
                      const checked = value === true;
                      updateConfig((draft) => {
                        draft.assistant.enabled = checked;
                      });
                    }}
                  />
                  <span>{t("settings.assistant.enabled")}</span>
                </label>
                <label
                  htmlFor="assistant-auto-reply"
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <Checkbox
                    id="assistant-auto-reply"
                    checked={config.assistant.autoReplyEnabled}
                    disabled={disabled}
                    onCheckedChange={(value) => {
                      const checked = value === true;
                      updateConfig((draft) => {
                        draft.assistant.autoReplyEnabled = checked;
                      });
                    }}
                  />
                  <span>{t("settings.assistant.autoReply")}</span>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t("settings.assistant.tone")}>
                  <SelectField
                    value={config.assistant.tone}
                    disabled={disabled}
                    options={TONE_OPTIONS.map((option) => ({
                      value: option.value,
                      label: t(option.labelKey),
                    }))}
                    onValueChange={(value) => {
                      updateConfig((draft) => {
                        draft.assistant.tone = value as AssistantTone;
                      });
                    }}
                  />
                </FormField>

                <FormField
                  label={t("settings.assistant.maxReplyLength")}
                  error={errorFor("assistant.maxReplyLength")}
                >
                  <Input
                    type="number"
                    min={100}
                    max={4000}
                    value={
                      Number.isFinite(config.assistant.maxReplyLength)
                        ? config.assistant.maxReplyLength
                        : ""
                    }
                    disabled={disabled}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      updateConfig((draft) => {
                        draft.assistant.maxReplyLength = Number.isFinite(value)
                          ? value
                          : Number.NaN;
                      });
                    }}
                  />
                </FormField>
              </div>

              <div className="grid gap-2">
                <p className="text-sm font-medium">{t("settings.section.capabilities")}</p>
                {SUPPORTED_MODULE_OPTIONS.map((option) => {
                  const inputId = `assistant-module-${option.key}`;
                  return (
                    <label
                      key={option.key}
                      htmlFor={inputId}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        id={inputId}
                        checked={config.modules[option.key]}
                        disabled={disabled}
                        aria-invalid={errorFor(`modules.${option.key}`) ? true : undefined}
                        onCheckedChange={(value) => {
                          const checked = value === true;
                          updateConfig((draft) => {
                            setModuleEnabled(draft, option.key, checked);
                          });
                        }}
                      />
                      <span>{t(option.labelKey)}</span>
                    </label>
                  );
                })}
                <p className="text-xs text-muted-foreground">
                  {t("onboarding.behavior.verticalModulesNote")}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reservas">
          <Card className="min-w-0">
            <CardContent className="grid min-w-0 gap-4 pt-6">
          <HelpTip
            label={t("assistant.help.reservations.label")}
            title={t("assistant.help.reservations.title")}
            moreHref="/help#assistant-lead-fields"
          >
            {t("assistant.help.reservations.body", {
              leads: leadPack.vocabulary.leads[locale],
            })}
          </HelpTip>
              <p className="text-sm font-medium">{t("settings.leadFieldsLegend")}</p>
              <p className="text-sm text-muted-foreground">
                {t("assistant.leadFields.intro", {
                  lead: leadPack.vocabulary.lead[locale],
                })}
              </p>
              <p
                className="text-xs font-medium text-foreground"
                data-slot="lead-fields-package-summary"
              >
                {recommendedSummary}
              </p>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {leadFieldGuidance.map((field) => {
                  const inputId = `assistant-lead-field-${field.key}`;
                  return (
                    <div
                      key={field.key}
                      data-slot="lead-field-card"
                      data-field={field.key}
                      className="grid min-w-0 gap-2 rounded-md border border-border p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <label
                          htmlFor={inputId}
                          className="flex cursor-pointer items-center gap-2 text-sm font-medium"
                        >
                          <Checkbox
                            id={inputId}
                            checked={config.lead.requiredFields.includes(field.key)}
                            disabled={disabled}
                            aria-describedby={field.describedBy}
                            onCheckedChange={(value) =>
                              toggleLeadField(field.key, value === true)
                            }
                          />
                          <span>{field.label}</span>
                        </label>
                        {field.recommended ? (
                          <Badge variant="secondarySoft" className="rounded-md">
                            {t("assistant.leadFields.recommended")}
                          </Badge>
                        ) : null}
                      </div>
                      <div
                        id={field.describedBy}
                        className="grid gap-1 text-xs text-muted-foreground"
                      >
                        <p>{field.description}</p>
                        <p>{field.example}</p>
                        <p>{field.impact}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              {errorFor("lead.requiredFields") ? (
                <p className="text-xs text-destructive">
                  {errorFor("lead.requiredFields")}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="atencion-humana">
          <Card className="min-w-0">
            <CardContent className="grid min-w-0 gap-4 pt-6">
          <HelpTip
            label={t("assistant.help.handoff.label")}
            title={t("assistant.help.handoff.title")}
            moreHref="/help#handoff"
          >
            {t("assistant.help.handoff.body")}
          </HelpTip>
              <div className="grid gap-2">
                <label
                  htmlFor="assistant-handoff-enabled"
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <Checkbox
                    id="assistant-handoff-enabled"
                    checked={config.handoff.enabled}
                    disabled={disabled}
                    onCheckedChange={(value) => {
                      const checked = value === true;
                      updateConfig((draft) => {
                        setHandoffEnabled(draft, checked);
                      });
                    }}
                  />
                  <span>{t("settings.handoff.enabled")}</span>
                </label>
                <label
                  htmlFor="assistant-handoff-hours"
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <Checkbox
                    id="assistant-handoff-hours"
                    checked={config.handoff.businessHoursOnly}
                    disabled={disabled}
                    onCheckedChange={(value) => {
                      const checked = value === true;
                      updateConfig((draft) => {
                        draft.handoff.businessHoursOnly = checked;
                      });
                    }}
                  />
                  <span>{t("settings.handoff.businessHoursOnly")}</span>
                </label>
                {errorFor("handoff.enabled") ? (
                  <p className="text-xs text-destructive">
                    {errorFor("handoff.enabled")}
                  </p>
                ) : null}
              </div>

              {config.handoff.enabled ? (
                <div className="grid gap-2 rounded-md border border-border p-3">
                  <p className="text-sm font-medium">
                    {t("settings.handoff.requirementsTitle")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("assistant.handoffHealth.checklistDraftNote")}
                  </p>
                  <ul className="grid gap-2">
                    <li className="flex flex-wrap items-center gap-2 text-sm">
                      <span>{t("config.module.humanHandoff")}</span>
                      <Badge
                        variant={config.modules.humanHandoff ? "successSoft" : "secondarySoft"}
                        className="rounded-md"
                      >
                        {t(
                          config.modules.humanHandoff
                            ? "settings.handoff.requirementDone"
                            : "settings.handoff.requirementMissing",
                        )}
                      </Badge>
                      {errorFor("modules.humanHandoff") ? (
                        <p className="w-full text-xs text-destructive">
                          {errorFor("modules.humanHandoff")}
                        </p>
                      ) : null}
                      {!config.modules.humanHandoff ? (
                        <Link
                          href="/assistant?tab=personalidad"
                          className="font-medium text-primary underline underline-offset-2"
                        >
                          {t("settings.handoff.actionEnableModule")}
                        </Link>
                      ) : null}
                    </li>
                    <li className="flex flex-wrap items-center gap-2 text-sm">
                      <span>{t("config.field.handoff.notifyWebhookUrl")}</span>
                      <Badge
                        variant={config.handoff.notifyWebhookUrl ? "successSoft" : "secondarySoft"}
                        className="rounded-md"
                      >
                        {t(
                          config.handoff.notifyWebhookUrl
                            ? "settings.handoff.requirementDone"
                            : "settings.handoff.requirementMissing",
                        )}
                      </Badge>
                      {errorFor("handoff.notifyWebhookUrl") ? (
                        <p className="w-full text-xs text-destructive">
                          {errorFor("handoff.notifyWebhookUrl")}
                        </p>
                      ) : null}
                      {!config.handoff.notifyWebhookUrl ? (
                        <Link
                          href="/settings#integraciones"
                          className="font-medium text-primary underline underline-offset-2"
                        >
                          {t("settings.handoff.actionSetWebhook")}
                        </Link>
                      ) : null}
                    </li>
                  </ul>
                </div>
              ) : null}

              <p className="text-xs text-muted-foreground">
                {config.handoff.enabled
                  ? t("settings.handoff.helpEnabled")
                  : t("settings.handoff.help")}
                {!config.handoff.enabled ? (
                  <>
                    {" "}
                    <Link
                      href="/settings#integraciones"
                      className="font-medium text-primary underline underline-offset-2"
                    >
                      {t("settings.nav.integrations")}
                    </Link>
                    .
                  </>
                ) : null}
              </p>

              <section
                data-slot="handoff-health"
                aria-labelledby="handoff-health-title"
                className="grid min-w-0 gap-3 rounded-md border border-border p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid min-w-0 gap-1">
                    <h3 id="handoff-health-title" className="text-sm font-semibold">
                      {t("assistant.handoffHealth.title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {t("assistant.handoffHealth.note")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={refreshHealth}
                    disabled={healthLoading}
                  >
                    {healthLoading
                      ? t("common.refreshing")
                      : t("common.refresh")}
                  </Button>
                </div>

                {!health ? (
                  healthLoading ? (
                    <p
                      role="status"
                      aria-busy="true"
                      className="text-sm text-muted-foreground"
                    >
                      {t("health.card.loading")}
                    </p>
                  ) : (
                    <Alert variant="destructive">
                      <AlertDescription className="flex flex-wrap items-center gap-2">
                        <span>{t("health.card.loadError")}</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={refreshHealth}
                        >
                          {t("common.retry")}
                        </Button>
                      </AlertDescription>
                    </Alert>
                  )
                ) : (
                  <>
                    <div
                      className="flex flex-wrap items-center gap-2"
                      aria-live="polite"
                    >
                      <Badge
                        variant={HEALTH_STATUS_BADGE_VARIANT[health.status]}
                        className="rounded-md"
                      >
                        {t(HEALTH_STATUS_LABEL_KEYS[health.status])}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {t("health.card.updatedAt", {
                          date: formatDateTime(
                            health.checkedAt,
                            tenantTimezone,
                            locale,
                          ),
                        })}
                      </span>
                    </div>

                    {health.reasons.length > 0 ? (
                      <ul className="grid list-disc gap-1 pl-5 text-sm">
                        {health.reasons.map((reason) => (
                          <li key={reason}>
                            {healthReasonText(reason, health, t)}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {t("health.card.noAlerts")}
                      </p>
                    )}

                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <div className="grid gap-0.5">
                        <dt className="text-xs text-muted-foreground">
                          {t("assistant.handoffHealth.channelLabel")}
                        </dt>
                        <dd>{whatsappHealthLabel(health, t)}</dd>
                      </div>
                      <div className="grid gap-0.5">
                        <dt className="text-xs text-muted-foreground">
                          {t("health.card.pendingHandoffs")}
                        </dt>
                        <dd>
                          <Link
                            href="/inbox?owner=handoff_requested"
                            className="font-medium text-primary underline underline-offset-2"
                          >
                            {t("health.card.waiting", {
                              count: formatNumber(
                                health.pending.handoffs,
                                locale,
                              ),
                            })}
                          </Link>
                        </dd>
                      </div>
                      <div className="grid gap-0.5">
                        <dt className="text-xs text-muted-foreground">
                          {t("health.card.humanConversations")}
                        </dt>
                        <dd>
                          <Link
                            href="/inbox?owner=human_owned"
                            className="font-medium text-primary underline underline-offset-2"
                          >
                            {t("health.card.attendedByPerson", {
                              count: formatNumber(
                                health.pending.humanOwned,
                                locale,
                              ),
                            })}
                          </Link>
                        </dd>
                      </div>
                      <div className="grid gap-0.5">
                        <dt className="text-xs text-muted-foreground">
                          {t("health.card.lastSuccess")}
                        </dt>
                        <dd>
                          {health.lastSuccessAt
                            ? formatDateTime(
                                health.lastSuccessAt,
                                tenantTimezone,
                                locale,
                              )
                            : t("health.card.noRecentMessages")}
                        </dd>
                      </div>
                      <div className="grid gap-0.5 sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">
                          {t("health.card.lastFailure")}
                        </dt>
                        <dd>
                          {healthAlertDetail(
                            health,
                            tenantTimezone,
                            locale,
                            t,
                          )}
                        </dd>
                      </div>
                    </dl>

                    {health.lastAlert ? (
                      <Alert variant="warning">
                        <AlertTitle>
                          {t("health.card.lastAlertTitle")}
                        </AlertTitle>
                        <AlertDescription className="grid gap-1">
                          <p className="text-foreground">
                            {health.lastAlert.reason}
                            {health.lastAlert.errorCode
                              ? ` · ${health.lastAlert.errorCode}`
                              : ""}{" "}
                            ·{" "}
                            {formatDateTime(
                              health.lastAlert.occurredAt,
                              tenantTimezone,
                              locale,
                            )}
                          </p>
                          {health.lastAlert.action ? (
                            <p>
                              {t("health.card.suggestedAction", {
                                action: health.lastAlert.action,
                              })}
                            </p>
                          ) : null}
                        </AlertDescription>
                      </Alert>
                    ) : null}
                  </>
                )}
              </section>

              <LockedSafetyRules />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="si-no-sabe">
          <Card className="min-w-0">
            <CardContent className="grid min-w-0 gap-4 pt-6">
          <HelpTip
            label={t("assistant.help.fallback.label")}
            title={t("assistant.help.fallback.title")}
            moreHref="/help#assistant"
          >
            {t("assistant.help.fallback.body")}
          </HelpTip>
              <FormField
                label={t("settings.assistant.fallback")}
                hint={t("assistant.fallbackHelp")}
                error={errorFor("assistant.fallback")}
              >
                <SelectField
                  value={config.assistant.fallback}
                  disabled={disabled}
                  options={FALLBACK_OPTIONS.map((option) => ({
                    value: option.value,
                    label: t(option.labelKey),
                  }))}
                  onValueChange={(value) => {
                    updateConfig((draft) => {
                      setAssistantFallback(draft, value as AssistantFallback);
                    });
                  }}
                />
              </FormField>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {isHandoffWebhookMissing(config) ? (
        <Alert variant="warning">
          <AlertDescription className="grid gap-1">
            <p>{t("settings.handoff.webhookMissing")}</p>
            <Link
              href="/settings#integraciones"
              className="font-medium text-primary underline underline-offset-2"
            >
              {t("preview.goToSettings")}
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert variant="success">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          onClick={() => {
            void save(false);
          }}
        >
          {pending === "draft" ? t("settings.actions.savingDraft") : t("settings.actions.saveDraft")}
        </Button>
        <Button
          type="button"
          disabled={disabled || isHandoffWebhookMissing(config)}
          onClick={() => {
            void save(true);
          }}
        >
          {pending === "publish" ? t("settings.actions.publishing") : t("settings.actions.publish")}
        </Button>
      </div>
    </div>
  );
}
