"use client";

import { useEffect, useRef, useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { useUnsavedChanges } from "@/components/unsaved-changes-provider";
import { logoutAndRedirect } from "@/lib/logout";
import { HelpTip } from "@/components/help/help-tip";
import { HealthSummaryCard } from "@/components/assistant/health-summary-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { getVerticalPack, type VerticalId } from "@ab/config";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { formatDateTime } from "@/lib/format";
import {
  healthAlertDetail,
  healthReasonText,
  HEALTH_STATUS_LABEL_KEYS,
  whatsappHealthLabel,
} from "@/lib/health";
import {
  CONFIG_LOCALES,
  VERTICAL_OPTIONS,
  previewVerticalSelection,
  issueLabel,
  type ConfigLocale,
} from "@/lib/config-model";
import { leadFieldLabel } from "@/lib/format";
import {
  diffSettingsSections,
  resolveSettingsIssueDestination,
} from "@/lib/settings-issues";
import type { MessageKey } from "@/lib/i18n";
import { IntegrationCapabilities } from "./integration-capabilities";
import { SettingsLayout, type SettingsLayoutSection } from "./settings-layout";
import { useTenantConfigDraft } from "./use-tenant-config";

const LOCALE_LABEL_KEYS: Record<ConfigLocale, MessageKey> = {
  es: "config.locale.es",
  en: "config.locale.en",
};

const LANGUAGE_OPTION_KEYS: Record<ConfigLocale, MessageKey> = {
  es: "language.es",
  en: "language.en",
};

function SectionFieldset({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset
      className={["grid min-w-0 gap-4 border-0 p-0", className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </fieldset>
  );
}

function SettingsLoading({
  label,
  block = false,
}: {
  label: string;
  block?: boolean;
}) {
  return (
    <p
      role="status"
      aria-busy="true"
      className={
        block
          ? "rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground"
          : "text-sm text-muted-foreground"
      }
    >
      {label}
    </p>
  );
}

function SettingsErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
    >
      <p>{message}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-fit"
          onClick={onRetry}
        >
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

function SettingsEmptyState({ description }: { description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
      {description}
    </div>
  );
}

function SettingsErrorSummary({
  innerRef,
  title,
  ariaLabel,
  issues,
  formatIssue,
}: {
  innerRef: React.RefObject<HTMLDivElement | null>;
  title?: string;
  ariaLabel?: string;
  issues: Array<{ path: string; message: string }>;
  formatIssue: (issue: { path: string; message: string }) => string;
}) {
  if (issues.length === 0) return null;

  function jumpToField(sectionId: string, fieldPath: string) {
    const section = document.getElementById(sectionId);
    const field = section
      ? Array.from(
          section.querySelectorAll<HTMLElement>("[data-field-path]"),
        ).find((element) => element.dataset.fieldPath === fieldPath)
      : undefined;
    const target = field ?? section;
    target?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    const control = field?.querySelector<HTMLElement>(
      'input:not([type="hidden"]), textarea, select, button, [role="combobox"], [role="checkbox"]',
    );
    control?.focus({ preventScroll: true });
  }

  return (
    <div ref={innerRef} tabIndex={-1} className="rounded-lg outline-none">
      <Alert variant="destructive" aria-label={ariaLabel}>
        {title ? <AlertTitle>{title}</AlertTitle> : null}
        <AlertDescription>
          <ul className="grid list-disc gap-1 pl-4">
            {issues.map((issue, index) => {
              const label = formatIssue(issue);
              const destination = resolveSettingsIssueDestination(issue.path);
              return (
                <li key={`${issue.path}:${issue.message}:${index}`}>
                  {destination.kind === "field" ? (
                    <button
                      type="button"
                      className="text-left font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      onClick={() =>
                        jumpToField(destination.sectionId, destination.fieldPath)
                      }
                    >
                      {label}
                    </button>
                  ) : destination.kind === "route" ? (
                    <Link
                      href={destination.href}
                      className="font-medium underline underline-offset-2"
                    >
                      {label}
                    </Link>
                  ) : (
                    <span>{label}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}

function WhatsAppSection() {
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  const { health, loading, error, refresh } = useShellHealth();

  if (!health) {
    return loading ? (
      <SettingsLoading label={t("health.card.loading")} />
    ) : (
      <SettingsErrorState
        message={error ?? t("health.card.loadError")}
        onRetry={refresh}
      />
    );
  }

  const statusLabel = whatsappHealthLabel(health, t);
  const statusVariant = health.whatsapp.active
    ? "successSoft"
    : health.whatsapp.configured
      ? "warningSoft"
      : "outline";
  const guidanceKey = health.whatsapp.active
    ? "settings.whatsapp.guidance.active"
    : health.whatsapp.configured
      ? "settings.whatsapp.guidance.inactive"
      : "settings.whatsapp.guidance.notConfigured";

  return (
    <div className="grid gap-3">
      <div className="grid gap-2">
        <p className="text-sm font-medium text-foreground">
          {t("settings.whatsapp.status")}
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant={statusVariant} className="rounded-md">
            {statusLabel}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {t("settings.whatsapp.overallStatus", {
              status: t(HEALTH_STATUS_LABEL_KEYS[health.status]),
            })}
          </span>
        </p>
        <p className="text-sm text-foreground">{t(guidanceKey)}</p>
        <p className="text-xs text-muted-foreground">
          {t("settings.whatsapp.help")}
        </p>
      </div>

      {health.reasons.length > 0 ? (
        <ul className="grid list-disc gap-1 pl-5 text-xs text-muted-foreground">
          {health.reasons.map((reason) => (
            <li key={reason}>{healthReasonText(reason, health, t)}</li>
          ))}
        </ul>
      ) : null}

      <dl className="grid gap-1 text-xs text-muted-foreground">
        <div className="flex flex-wrap gap-1">
          <dt className="font-medium">{t("health.card.lastSuccess")}:</dt>
          <dd>
            {health.lastSuccessAt
              ? formatDateTime(health.lastSuccessAt, tenantTimezone, locale)
              : t("health.card.noRecentMessages")}
          </dd>
        </div>
        {health.status !== "operational" || health.lastAlert ? (
          <div className="flex flex-wrap gap-1">
            <dt className="font-medium">{t("health.card.lastFailure")}:</dt>
            <dd>{healthAlertDetail(health, tenantTimezone, locale, t)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <a
          href="#estado"
          className="font-medium text-primary underline underline-offset-2"
        >
          {t("settings.whatsapp.openStatus")}
        </a>
        <Link
          href="/help#settings-integrations"
          className="font-medium text-primary underline underline-offset-2"
        >
          {t("help.more")}
        </Link>
      </div>
    </div>
  );
}

function AccountSection() {
  const { t, locale, setLocale } = useI18n();
  const { user, loading, error, refresh } = useAppShell();
  const { confirmDiscard } = useUnsavedChanges();
  const [loggingOut, setLoggingOut] = useState(false);
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";
  const passwordHref = user?.email
    ? `/cambiar-password?email=${encodeURIComponent(user.email)}`
    : "/cambiar-password";

  function logout() {
    if (loggingOut) return;
    confirmDiscard(() => {
      setLoggingOut(true);
      void logoutAndRedirect();
    });
  }

  return (
    <div className="grid gap-3">
      <section className="grid gap-2 rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground">
          {t("settings.account.profile")}
        </h3>
        {user ? (
          <dl className="grid gap-1 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">
                {t("settings.account.name")}
              </dt>
              <dd>{user.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                {t("settings.account.email")}
              </dt>
              <dd>{user.email}</dd>
            </div>
          </dl>
        ) : loading ? (
          <SettingsLoading label={t("common.loading")} />
        ) : (
          <SettingsErrorState
            message={error ?? t("settings.account.loadError")}
            onRetry={() => {
              void refresh();
            }}
          />
        )}
      </section>

      <section className="grid gap-2 rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground">
          {t("settings.account.language")}
        </h3>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={t("header.language")}
        >
          {CONFIG_LOCALES.map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={locale === option ? "default" : "outline"}
              aria-pressed={locale === option}
              onClick={() => setLocale(option)}
            >
              {t(LANGUAGE_OPTION_KEYS[option])}
            </Button>
          ))}
        </div>
      </section>

      <section className="grid gap-2 rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground">
          {t("settings.account.password")}
        </h3>
        <p>
          <Link
            href={passwordHref}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            {t("settings.account.password")}
          </Link>
        </p>
      </section>

      <section className="grid gap-2 rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground">
          {t("settings.account.legal")}
        </h3>
        <ul className="grid gap-1 text-sm">
          <li>
            <Link
              href="/privacy-policy"
              className="text-primary underline underline-offset-2"
            >
              {t("link.privacy")}
            </Link>
          </li>
          <li>
            <Link
              href="/terms"
              className="text-primary underline underline-offset-2"
            >
              {t("link.terms")}
            </Link>
          </li>
          <li>
            <Link
              href="/data-rights"
              className="text-primary underline underline-offset-2"
            >
              {t("link.dataRights")}
            </Link>
          </li>
          {canSeeLegal ? (
            <li>
              <Link
                href="/settings/legal"
                className="text-primary underline underline-offset-2"
              >
                {t("header.menu.legal")}
              </Link>
            </li>
          ) : null}
        </ul>
      </section>

      <section className="grid gap-2 rounded-lg border border-border p-4">
        <Button
          type="button"
          variant="secondary"
          className="w-fit"
          onClick={logout}
          disabled={loggingOut}
          loading={loggingOut}
        >
          {loggingOut ? t("header.menu.loggingOut") : t("header.menu.logout")}
        </Button>
      </section>
    </div>
  );
}

export function SettingsScreen() {
  const { locale, t } = useI18n();
  const {
    settings,
    config,
    jsonText,
    jsonError,
    issues,
    notice,
    error,
    loading,
    pending,
    dirty,
    disabled,
    errorFor,
    updateConfig,
    changeJson,
    discardJson,
    discardLocalChanges,
    retrySettings,
    save,
  } = useTenantConfigDraft();
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const [pendingVerticalId, setPendingVerticalId] = useState<VerticalId | null>(
    null,
  );
  const verticalTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (issues.length > 0) errorSummaryRef.current?.focus();
  }, [issues]);

  const pendingPackPreview =
    config &&
    pendingVerticalId &&
    pendingVerticalId !== config.business.verticalId
      ? previewVerticalSelection(config, pendingVerticalId)
      : null;

  function toggleLanguage(locale: ConfigLocale, checked: boolean) {
    updateConfig((draft) => {
      const current = draft.business.languages;
      if (checked) {
        if (!current.includes(locale)) draft.business.languages = [...current, locale];
        if (!draft.business.languages.includes(draft.business.defaultLanguage)) {
          draft.business.defaultLanguage = locale;
        }
      } else {
        const next = current.filter((value) => value !== locale);
        if (next.length === 0) return;
        draft.business.languages = next;
        if (!next.includes(draft.business.defaultLanguage)) {
          draft.business.defaultLanguage = next[0] ?? "es";
        }
      }
    });
  }

  const sections: SettingsLayoutSection[] = [];
  if (config) {
    const pack = getVerticalPack(config.business.verticalId);
    const ownerAlerts = config.notifications.ownerAlerts;
    const ownerAlertsEnabled = Boolean(ownerAlerts?.enabled);
    const ownerAlertRequirements = [
      {
        key: "phone",
        labelKey: "settings.notifications.ownerPhone" as MessageKey,
        ready: Boolean(ownerAlerts?.phone?.trim()),
      },
      {
        key: "templateName",
        labelKey: "settings.notifications.templateName" as MessageKey,
        ready: Boolean(ownerAlerts?.templateName?.trim()),
      },
      {
        key: "templateLanguage",
        labelKey: "settings.notifications.templateLanguage" as MessageKey,
        ready: Boolean(ownerAlerts?.templateLanguage?.trim()),
      },
    ];
    sections.push(
    {
      id: "negocio",
      label: t("settings.nav.business"),
      help: (
        <HelpTip
          label={t("settings.help.business.label")}
          title={t("settings.help.business.title")}
          moreHref="/help#settings-pack"
        >
          {t("settings.help.business.body")}
        </HelpTip>
      ),
      content: (
        <SectionFieldset>
          <FormField
            data-field-path="business.name"
            label={t("settings.business.name")}
            error={errorFor("business.name")}
          >
            <Input
              value={config.business.name}
              disabled={disabled}
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.name = value;
                });
              }}
            />
          </FormField>

          <FormField
            data-field-path="business.verticalId"
            label={t("settings.business.verticalId")}
            hint={`${t("settings.business.verticalHelp")} ${pack.description[locale]}`}
          >
            <SelectField
              value={config.business.verticalId}
              disabled={disabled}
              triggerRef={verticalTriggerRef}
              options={VERTICAL_OPTIONS.map((option) => ({
                value: option.id,
                label: option.name[locale],
              }))}
              onValueChange={(value) => {
                const verticalId = value as VerticalId;
                if (verticalId === config.business.verticalId) return;
                setPendingVerticalId(verticalId);
              }}
            />
          </FormField>
          <p className="text-xs text-muted-foreground">
            {t("settings.business.packVocabulary", {
              leads: pack.vocabulary.leads[locale],
              catalog: pack.vocabulary.catalog[locale],
            })}
          </p>

          <FormField
            data-field-path="business.address"
            label={t("settings.business.address")}
            error={errorFor("business.address")}
          >
            <Input
              value={config.business.address ?? ""}
              disabled={disabled}
              placeholder={t("settings.business.addressPlaceholder")}
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.address = value;
                });
              }}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              data-field-path="business.mapsUrl"
              label={t("settings.business.mapsUrl")}
              error={errorFor("business.mapsUrl")}
            >
              <Input
                type="url"
                value={config.business.mapsUrl ?? ""}
                disabled={disabled}
                placeholder={t("settings.business.mapsUrlPlaceholder")}
                onChange={(event) => {
                  const value = event.target.value;
                  updateConfig((draft) => {
                    draft.business.mapsUrl = value;
                  });
                }}
              />
            </FormField>

            <FormField
              data-field-path="business.currency"
              label={t("settings.business.currency")}
              error={errorFor("business.currency")}
            >
              <SelectField
                value={config.business.currency ?? ""}
                disabled={disabled}
                options={[
                  { value: "", label: "—" },
                  ...pack.currencies.map((currency) => ({
                    value: currency,
                    label: currency,
                  })),
                ]}
                onValueChange={(value) => {
                  updateConfig((draft) => {
                    draft.business.currency = value;
                  });
                }}
              />
            </FormField>
          </div>

          <FormField
            data-field-path="business.timezone"
            label={t("settings.business.timezone")}
            hint={t("settings.business.timezoneHelp")}
            error={errorFor("business.timezone")}
          >
            <Input
              value={config.business.timezone}
              disabled={disabled}
              placeholder="America/Hermosillo"
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.timezone = value;
                });
              }}
            />
          </FormField>

          <fieldset
            data-field-path="business.languages"
            className="grid min-w-0 gap-2 border-0 p-0"
          >
            <legend className="text-sm font-medium text-foreground">
              {t("settings.business.languages")}
            </legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {CONFIG_LOCALES.map((language) => {
                const checked = config.business.languages.includes(language);
                const lastOne =
                  checked && config.business.languages.length === 1;
                const inputId = `settings-language-${language}`;
                return (
                  <label
                    key={language}
                    htmlFor={inputId}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id={inputId}
                      checked={checked}
                      disabled={disabled || lastOne}
                      onCheckedChange={(value) =>
                        toggleLanguage(language, value === true)
                      }
                    />
                    {t(LOCALE_LABEL_KEYS[language])}
                  </label>
                );
              })}
            </div>
            {errorFor("business.languages") ? (
              <p className="text-xs text-destructive">
                {errorFor("business.languages")}
              </p>
            ) : null}
          </fieldset>

          <FormField
            data-field-path="business.defaultLanguage"
            label={t("settings.business.defaultLanguage")}
            error={errorFor("business.defaultLanguage")}
          >
            <SelectField
              value={config.business.defaultLanguage}
              disabled={disabled}
              options={config.business.languages.map((language) => ({
                value: language,
                label: t(LOCALE_LABEL_KEYS[language]),
              }))}
              onValueChange={(value) => {
                const next = value as ConfigLocale;
                updateConfig((draft) => {
                  draft.business.defaultLanguage = next;
                });
              }}
            />
          </FormField>

          <FormField
            data-field-path="retentionDays"
            label={t("settings.business.retentionDays")}
            hint={t("settings.business.retentionHelp")}
            error={errorFor("retentionDays")}
          >
            <Input
              type="number"
              min={7}
              max={3650}
              value={
                Number.isFinite(config.retentionDays)
                  ? config.retentionDays
                  : ""
              }
              disabled={disabled}
              onChange={(event) => {
                const value = Number(event.target.value);
                updateConfig((draft) => {
                  draft.retentionDays = Number.isFinite(value)
                    ? value
                    : Number.NaN;
                });
              }}
            />
          </FormField>
        </SectionFieldset>
      ),
    },
    {
      id: "whatsapp",
      label: t("settings.nav.whatsapp"),
      help: (
        <HelpTip
          label={t("settings.help.whatsapp.label")}
          title={t("settings.help.whatsapp.title")}
          moreHref="/help#settings-integrations"
        >
          {t("settings.help.whatsapp.body")}
        </HelpTip>
      ),
      content: <WhatsAppSection />,
    },
    {
      id: "avisos",
      label: t("settings.nav.notifications"),
      help: (
        <HelpTip
          label={t("settings.help.notifications.label")}
          title={t("settings.help.notifications.title")}
          moreHref="/help#settings-notifications"
        >
          {t("settings.help.notifications.body")}
        </HelpTip>
      ),
      description: t("settings.section.notificationsDescription"),
      content: (
        <SectionFieldset>
          <fieldset className="grid min-w-0 gap-3 border-0 p-0">
            <legend className="text-sm font-semibold text-foreground">
              {t("settings.notifications.ownerAlertsLegend")}
            </legend>
            <label
              htmlFor="settings-owner-alerts-enabled"
              className="flex cursor-pointer items-center gap-2 text-sm"
            >
              <Checkbox
                id="settings-owner-alerts-enabled"
                checked={config.notifications.ownerAlerts?.enabled ?? false}
                disabled={disabled}
                onCheckedChange={(value) => {
                  const checked = value === true;
                  updateConfig((draft) => {
                    draft.notifications.ownerAlerts = {
                      ...(draft.notifications.ownerAlerts ?? {}),
                      enabled: checked,
                    };
                  });
                }}
              />
              {t("settings.notifications.ownerAlertsEnabled")}
            </label>
            <p className="text-xs text-muted-foreground">
              {t("settings.notifications.ownerAlertsHelp")}
            </p>
            <p className="text-sm text-foreground">
              {t("settings.notifications.ownerAlertsPublishHelp")}
            </p>
            {ownerAlertsEnabled ? (
              <div
                role="group"
                aria-label={t("settings.notifications.ownerAlertsRequirementsAria")}
                className="flex flex-wrap gap-2"
              >
                {ownerAlertRequirements.map((requirement) => (
                  <span
                    key={requirement.key}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs"
                  >
                    <span>{t(requirement.labelKey)}</span>
                    <Badge
                      variant={requirement.ready ? "successSoft" : "warningSoft"}
                      className="rounded-md"
                    >
                      {t(
                        requirement.ready
                          ? "settings.handoff.requirementDone"
                          : "settings.handoff.requirementMissing",
                      )}
                    </Badge>
                  </span>
                ))}
              </div>
            ) : null}

            <FormField
              data-field-path="notifications.ownerAlerts.phone"
              label={t("settings.notifications.ownerPhone")}
              hint={t("settings.notifications.ownerPhoneHelp")}
              error={errorFor("notifications.ownerAlerts.phone")}
            >
              <Input
                value={config.notifications.ownerAlerts?.phone ?? ""}
                disabled={disabled}
                placeholder="+521555000000"
                onChange={(event) => {
                  const value = event.target.value;
                  updateConfig((draft) => {
                    draft.notifications.ownerAlerts = {
                      ...(draft.notifications.ownerAlerts ?? { enabled: false }),
                      phone: value,
                    };
                  });
                }}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                data-field-path="notifications.ownerAlerts.templateName"
                label={t("settings.notifications.templateName")}
                hint={t("settings.notifications.templateNameHelp")}
                error={errorFor("notifications.ownerAlerts.templateName")}
              >
                <Input
                  value={config.notifications.ownerAlerts?.templateName ?? ""}
                  disabled={disabled}
                  placeholder="owner_alert"
                  onChange={(event) => {
                    const value = event.target.value;
                    updateConfig((draft) => {
                      draft.notifications.ownerAlerts = {
                        ...(draft.notifications.ownerAlerts ?? { enabled: false }),
                        templateName: value,
                      };
                    });
                  }}
                />
              </FormField>

              <FormField
                data-field-path="notifications.ownerAlerts.templateLanguage"
                label={t("settings.notifications.templateLanguage")}
                hint={t("settings.notifications.templateLanguageHelp")}
                error={errorFor("notifications.ownerAlerts.templateLanguage")}
              >
                <Input
                  value={config.notifications.ownerAlerts?.templateLanguage ?? ""}
                  disabled={disabled}
                  placeholder={t(
                    "settings.notifications.templateLanguagePlaceholder",
                  )}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateConfig((draft) => {
                      draft.notifications.ownerAlerts = {
                        ...(draft.notifications.ownerAlerts ?? { enabled: false }),
                        templateLanguage: value,
                      };
                    });
                  }}
                />
              </FormField>
            </div>
          </fieldset>
        </SectionFieldset>
      ),
    },
    {
      id: "integraciones",
      label: t("settings.nav.integrations"),
      help: (
        <HelpTip
          label={t("settings.help.integrations.label")}
          title={t("settings.help.integrations.title")}
          moreHref="/help#settings-integrations"
        >
          {t("settings.help.integrations.body")}
        </HelpTip>
      ),
      description: t("settings.section.integrationsDescription"),
      content: (
        <div className="grid gap-4">
          <IntegrationCapabilities config={config} />
          <p>
            <Link
              href="/help#settings-integrations"
              className="text-sm font-medium text-primary underline underline-offset-2"
            >
              {t("settings.integrations.helpLink")}
            </Link>
          </p>
          <SectionFieldset>
            <h3 className="text-sm font-semibold">
              {t("settings.integrations.handoffGroup")}
            </h3>
            <FormField
              data-field-path="handoff.notifyWebhookUrl"
              label={t("settings.handoff.webhook")}
              hint={t("settings.handoff.help")}
              error={errorFor("handoff.notifyWebhookUrl")}
            >
              <Input
                type="url"
                value={config.handoff.notifyWebhookUrl ?? ""}
                disabled={disabled}
                placeholder={t("settings.handoff.webhookPlaceholder")}
                onChange={(event) => {
                  const value = event.target.value;
                  updateConfig((draft) => {
                    draft.handoff.notifyWebhookUrl = value;
                  });
                }}
              />
            </FormField>
            {config.handoff.enabled && !config.handoff.notifyWebhookUrl?.trim() ? (
              <p className="text-xs text-muted-foreground" role="status">
                {t("settings.handoff.webhookRequiredActive")}
              </p>
            ) : null}

            <div className="grid gap-3 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">
                {t("settings.integrations.webhooksGroup")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("settings.integrations.webhooksGroupHelp")}
              </p>
              <FormField
                data-field-path="notifications.leadWebhookUrl"
                label={t("settings.notifications.leadWebhook")}
                hint={t("settings.capabilities.webhook.leadHelp")}
                error={errorFor("notifications.leadWebhookUrl")}
              >
                <Input
                  type="url"
                  value={config.notifications.leadWebhookUrl ?? ""}
                  disabled={disabled}
                  placeholder={t("settings.notifications.leadWebhookPlaceholder")}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateConfig((draft) => {
                      draft.notifications.leadWebhookUrl = value;
                    });
                  }}
                />
              </FormField>

              <FormField
                data-field-path="notifications.alertWebhookUrl"
                label={t("settings.notifications.alertWebhook")}
                hint={t("settings.capabilities.webhook.alertHelp")}
                error={errorFor("notifications.alertWebhookUrl")}
              >
                <Input
                  type="url"
                  value={config.notifications.alertWebhookUrl ?? ""}
                  disabled={disabled}
                  placeholder={t("settings.notifications.alertWebhookPlaceholder")}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateConfig((draft) => {
                      draft.notifications.alertWebhookUrl = value;
                    });
                  }}
                />
              </FormField>
            </div>
          </SectionFieldset>
        </div>
      ),
    },
    {
      id: "estado",
      label: t("settings.nav.status"),
      help: (
        <HelpTip
          label={t("settings.help.status.label")}
          title={t("settings.help.status.title")}
          moreHref="/help#whatsapp"
        >
          {t("settings.help.status.body")}
        </HelpTip>
      ),
      content: <HealthSummaryCard />,
    },
    );
  }
  sections.push(
    {
      id: "cuenta",
      label: t("settings.nav.account"),
      help: (
        <HelpTip
          label={t("settings.help.account.label")}
          title={t("settings.help.account.title")}
          moreHref="/help#account"
        >
          {t("settings.help.account.body")}
        </HelpTip>
      ),
      description: t("settings.section.accountDescription"),
      content: <AccountSection />,
    }
  );
  if (config) {
    sections.push(
    {
      id: "avanzado",
      label: t("settings.nav.advanced"),
      help: (
        <HelpTip
          label={t("settings.help.advanced.label")}
          title={t("settings.help.advanced.title")}
          moreHref="/help#settings-validation"
        >
          {t("settings.help.advanced.body")}
        </HelpTip>
      ),
      content: (
        <div className="grid gap-4">
          <p className="text-xs text-muted-foreground">
            {t("settings.advanced.help")}
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="config-json">
              {t("settings.advanced.label")}
            </Label>
            <Textarea
              id="config-json"
              className="min-h-56 font-mono"
              value={jsonText}
              spellCheck={false}
              disabled={pending !== null}
              aria-invalid={jsonError ? true : undefined}
              aria-describedby={jsonError ? "config-json-error" : undefined}
              onChange={(event) => changeJson(event.target.value)}
            />
            {jsonError ? (
              <p
                id="config-json-error"
                className="text-xs text-destructive"
                role="alert"
              >
                {jsonError}
              </p>
            ) : null}
          </div>
          {jsonError ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-fit"
                disabled={pending !== null}
                onClick={discardJson}
              >
                {t("settings.advanced.discardJson")}
              </Button>
            </div>
          ) : null}
        </div>
      ),
    }
    );
  }

  const settingsDiff = config
    ? diffSettingsSections(config, settings?.published ?? null)
    : null;
  const pendingImpact = pendingPackPreview?.impact ?? null;
  const pendingFromPack = pendingImpact
    ? getVerticalPack(pendingImpact.fromVerticalId)
    : null;
  const pendingToPack = pendingImpact
    ? getVerticalPack(pendingImpact.toVerticalId)
    : null;
  const updatedItems: string[] = [];
  const preservedItems: string[] = [];
  if (pendingImpact && pendingFromPack && pendingToPack) {
    updatedItems.push(
      t("settings.packPreview.verticalChanged", {
        from: pendingFromPack.name[locale],
        to: pendingToPack.name[locale],
      }),
    );
    if (pendingImpact.fromPackVersion !== pendingImpact.toPackVersion) {
      updatedItems.push(
        t("settings.packPreview.packVersionChanged", {
          from: pendingImpact.fromPackVersion,
          to: pendingImpact.toPackVersion,
        }),
      );
    }
    if (pendingImpact.vocabularyChanged) {
      updatedItems.push(
        t("settings.packPreview.vocabularyChanged", {
          leadsFrom: pendingFromPack.vocabulary.leads[locale],
          catalogFrom: pendingFromPack.vocabulary.catalog[locale],
          leadsTo: pendingToPack.vocabulary.leads[locale],
          catalogTo: pendingToPack.vocabulary.catalog[locale],
        }),
      );
    }
    for (const moduleChange of pendingImpact.modules) {
      updatedItems.push(
        t(
          moduleChange.to
            ? "settings.packPreview.moduleEnabled"
            : "settings.packPreview.moduleDisabled",
          {
            module: t(`config.module.${moduleChange.key}` as MessageKey),
          },
        ),
      );
    }
    if (
      pendingImpact.leadFields.outcome === "defaulted" &&
      JSON.stringify(pendingImpact.leadFields.previous) !==
        JSON.stringify(pendingImpact.leadFields.next)
    ) {
      updatedItems.push(
        t("settings.packPreview.leadFieldsDefaulted", {
          fields: pendingImpact.leadFields.next
            .map((field) => leadFieldLabel(field, t))
            .join(", "),
        }),
      );
    }
    if (pendingImpact.currency.outcome === "defaulted") {
      updatedItems.push(
        t("settings.packPreview.currencyDefaulted", {
          currency: pendingImpact.currency.value,
        }),
      );
    }
    if (pendingImpact.hours.outcome === "created") {
      updatedItems.push(t("settings.packPreview.hoursCreated"));
    } else if (pendingImpact.hours.outcome === "preserved") {
      preservedItems.push(t("settings.packPreview.hoursPreserved"));
    }
    if (pendingImpact.policies.outcome === "created") {
      updatedItems.push(t("settings.packPreview.policiesCreated"));
    } else if (pendingImpact.policies.outcome === "preserved") {
      preservedItems.push(t("settings.packPreview.policiesPreserved"));
    }
    if (pendingImpact.currency.outcome === "preserved") {
      preservedItems.push(
        t("settings.packPreview.currencyPreserved", {
          currency: pendingImpact.currency.value,
        }),
      );
    }
    if (pendingImpact.leadFields.outcome === "preserved") {
      preservedItems.push(
        t("settings.packPreview.leadFieldsPreserved", {
          fields: pendingImpact.leadFields.next
            .map((field) => leadFieldLabel(field, t))
            .join(", "),
        }),
      );
    }
  }

  return (
    <>
    <SettingsLayout
      scrollKey={config ? "loaded" : "loading"}
      title={t("settings.title")}
      description={t("settings.pageDescription")}
      sections={sections}
      dirty={dirty}
      saving={pending !== null}
      saveDisabled={jsonError !== null}
      onSave={() => {
        void save(false);
      }}
      onDiscard={discardLocalChanges}
      saveLabel={
        pending === "draft"
          ? t("settings.actions.savingDraft")
          : t("settings.actions.saveDraft")
      }
      discardLabel={t("settings.actions.discard")}
      dirtyLabel={t("settings.status.unsaved")}
      navLabel={t("settings.nav.label")}
      headerAside={
        config ? (
          <>
            <div
              className="flex flex-wrap items-center gap-2"
              aria-live="polite"
            >
              {settings?.publishedVersion ? (
                <Badge variant="successSoft" className="rounded-md">
                  {t("settings.status.publishedVersion", {
                    version: settings.publishedVersion,
                  })}
                </Badge>
              ) : (
                <Badge variant="secondarySoft" className="rounded-md">
                  {t("settings.status.unpublished")}
                </Badge>
              )}
              {settings?.draftVersion ? (
                <Badge variant="warningSoft" className="rounded-md">
                  {t("settings.status.draftVersion", {
                    version: settings.draftVersion,
                  })}
                </Badge>
              ) : null}
              {dirty ? (
                <Badge variant="warningSoft" className="rounded-md">
                  {t("settings.status.unsaved")}
                </Badge>
              ) : null}
            </div>
            <Button
              type="button"
              disabled={disabled}
              loading={pending === "publish"}
              onClick={() => {
                void save(true);
              }}
            >
              {pending === "publish"
                ? t("settings.actions.publishing")
                : t("settings.actions.publish")}
            </Button>
          </>
        ) : undefined
      }
      feedback={
        <>
          {!config && loading && !error ? (
            <SettingsLoading label={t("settings.loading")} block />
          ) : null}
          {!config && !loading && !error ? (
            <SettingsEmptyState description={t("settings.empty")} />
          ) : null}
          {error ? (
            <SettingsErrorState
              message={error}
              onRetry={!config ? retrySettings : undefined}
            />
          ) : null}
          {jsonError ? (
            <SettingsErrorState message={t("settings.jsonErrorBanner")} />
          ) : null}
          {settingsDiff ? (
            <section
              data-slot="settings-diff-summary"
              aria-label={t("settings.diff.title")}
              className="grid gap-2 rounded-xl border border-border bg-background p-4"
            >
              <h2 className="text-sm font-semibold">{t("settings.diff.title")}</h2>
              {!settingsDiff.hasPublished ? (
                <p className="text-sm text-muted-foreground">
                  {t("settings.diff.noPublished")}
                </p>
              ) : settingsDiff.changed.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("settings.diff.empty")}
                </p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {settingsDiff.changed.map((section) => (
                    <li key={section.key}>
                      <Badge variant="outline">{t(section.labelKey)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
          <SettingsErrorSummary
            innerRef={errorSummaryRef}
            issues={issues}
            title={t("settings.issues.title")}
            ariaLabel={t("settings.issues.aria")}
            formatIssue={(issue) => issueLabel(issue, t)}
          />
          {notice ? (
            <Alert variant="success">
              <AlertDescription className="text-foreground">
                {notice}
              </AlertDescription>
            </Alert>
          ) : null}
        </>
      }
    />
    <AlertDialog
      open={Boolean(pendingPackPreview)}
      onOpenChange={(open) => {
        if (!open) setPendingVerticalId(null);
      }}
    >
      <AlertDialogContent
        className="max-h-[85svh] overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          verticalTriggerRef.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {pendingToPack
              ? t("settings.packPreview.title", {
                  pack: pendingToPack.name[locale],
                })
              : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pendingFromPack && pendingToPack
              ? t("settings.packPreview.description", {
                  from: pendingFromPack.name[locale],
                  to: pendingToPack.name[locale],
                })
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {pendingImpact ? (
          <div className="grid gap-3 text-sm">
            <section className="grid gap-1">
              <h3 className="font-medium">
                {t("settings.packPreview.updatedTitle")}
              </h3>
              <ul className="grid list-disc gap-1 pl-5">
                {updatedItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            {preservedItems.length > 0 ? (
              <section className="grid gap-1">
                <h3 className="font-medium">
                  {t("settings.packPreview.preservedTitle")}
                </h3>
                <ul className="grid list-disc gap-1 pl-5">
                  {preservedItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            <p className="text-xs text-muted-foreground">
              {t("settings.packPreview.dataPreserved")}
            </p>
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>
            {t("settings.packPreview.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (!pendingPackPreview) return;
              const next = pendingPackPreview.next;
              setPendingVerticalId(null);
              updateConfig((draft) => {
                Object.assign(draft, next);
              });
            }}
          >
            {t("settings.packPreview.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
