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
  EmptyState,
  ErrorState,
  FormErrorSummary,
  InlineNotice,
  LoadingState,
} from "@/components/ui";
import { getVerticalPack, type VerticalId } from "@ab/config";
import {
  CONFIG_LOCALES,
  VERTICAL_OPTIONS,
  applyVerticalSelection,
  issueLabel,
  type ConfigLocale,
} from "@/lib/config-model";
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

const VERTICAL_LABEL_KEYS: Record<VerticalId, MessageKey> = {
  generic: "config.vertical.generic.name",
  restaurant: "config.vertical.restaurant.name",
};

const VERTICAL_DESCRIPTION_KEYS: Record<VerticalId, MessageKey> = {
  generic: "config.vertical.generic.description",
  restaurant: "config.vertical.restaurant.description",
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="error-text">
      {message}
    </p>
  );
}

function WhatsAppSection() {
  const { t } = useI18n();
  const { health, loading, error, refresh } = useShellHealth();

  if (!health) {
    return loading ? (
      <LoadingState label={t("health.card.loading")} />
    ) : (
      <ErrorState
        message={error ?? t("health.card.loadError")}
        onRetry={refresh}
      />
    );
  }

  const statusLabel = health.whatsapp.active
    ? t("health.card.whatsapp.active")
    : health.whatsapp.configured
      ? t("health.card.whatsapp.inactive")
      : t("health.card.whatsapp.none");
  const statusClass = health.whatsapp.active
    ? "badge badge-published"
    : health.whatsapp.configured
      ? "badge badge-draft"
      : "badge";

  return (
    <div className="stack">
      <p className="label flush">{t("settings.whatsapp.status")}</p>
      <p className="flush">
        <span className={statusClass}>{statusLabel}</span>
      </p>
      <p className="meta flush">{t("settings.whatsapp.help")}</p>
      <p className="flush">
        <a href="#estado" className="btn-link">
          {t("settings.whatsapp.openStatus")}
        </a>
      </p>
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
    <div className="stack">
      <section className="settings-account-block">
        <h3 className="context-title">{t("settings.account.profile")}</h3>
        {user ? (
          <dl className="context-facts context-facts-compact">
            <div>
              <dt>{t("settings.account.name")}</dt>
              <dd>{user.fullName}</dd>
            </div>
            <div>
              <dt>{t("settings.account.email")}</dt>
              <dd>{user.email}</dd>
            </div>
          </dl>
        ) : loading ? (
          <LoadingState label={t("common.loading")} />
        ) : (
          <ErrorState
            message={error ?? t("settings.account.loadError")}
            onRetry={() => {
              void refresh();
            }}
          />
        )}
      </section>

      <section className="settings-account-block">
        <h3 className="context-title">{t("settings.account.language")}</h3>
        <div
          className="row"
          role="group"
          aria-label={t("header.language")}
        >
          {CONFIG_LOCALES.map((option) => (
            <button
              key={option}
              type="button"
              className={`chip${locale === option ? " active" : ""}`}
              aria-pressed={locale === option}
              onClick={() => setLocale(option)}
            >
              {t(LANGUAGE_OPTION_KEYS[option])}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-account-block">
        <h3 className="context-title">{t("settings.account.password")}</h3>
        <p className="flush">
          <Link href={passwordHref} className="btn btn-secondary">
            {t("settings.account.password")}
          </Link>
        </p>
      </section>

      <section className="settings-account-block">
        <h3 className="context-title">{t("settings.account.legal")}</h3>
        <ul className="settings-link-list">
          <li>
            <Link href="/privacy-policy">{t("link.privacy")}</Link>
          </li>
          <li>
            <Link href="/terms">{t("link.terms")}</Link>
          </li>
          <li>
            <Link href="/data-rights">{t("link.dataRights")}</Link>
          </li>
          {canSeeLegal ? (
            <li>
              <Link href="/settings/legal">{t("header.menu.legal")}</Link>
            </li>
          ) : null}
        </ul>
      </section>

      <section className="settings-account-block">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={logout}
          disabled={loggingOut}
        >
          {loggingOut ? t("header.menu.loggingOut") : t("header.menu.logout")}
        </button>
      </section>
    </div>
  );
}

export function SettingsScreen() {
  const { t } = useI18n();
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

  useEffect(() => {
    if (issues.length > 0) errorSummaryRef.current?.focus();
  }, [issues]);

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
    sections.push(
    {
      id: "negocio",
      label: t("settings.nav.business"),
      help: (
        <HelpTip
          label={t("settings.help.business.label")}
          title={t("settings.help.business.title")}
          moreHref="/help#setup"
        >
          {t("settings.help.business.body")}
        </HelpTip>
      ),
      content: (
        <fieldset className="config-fieldset settings-fieldset">
          <div className="field">
            <label className="label" htmlFor="config-business-name">
              {t("settings.business.name")}
            </label>
            <input
              id="config-business-name"
              className="input"
              value={config.business.name}
              disabled={disabled}
              aria-invalid={errorFor("business.name") ? true : undefined}
              aria-describedby={errorFor("business.name") ? "err-business-name" : undefined}
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.name = value;
                });
              }}
            />
            <FieldError id="err-business-name" message={errorFor("business.name")} />
          </div>

          <div className="field">
            <label className="label" htmlFor="config-business-vertical">
              {t("settings.business.verticalId")}
            </label>
            <select
              id="config-business-vertical"
              className="select"
              value={config.business.verticalId}
              disabled={disabled}
              aria-describedby="config-business-vertical-help"
              onChange={(event) => {
                const verticalId = event.target.value as VerticalId;
                const next = applyVerticalSelection(config, verticalId);
                updateConfig((draft) => {
                  Object.assign(draft, next);
                });
              }}
            >
              {VERTICAL_OPTIONS.map((pack) => (
                <option key={pack.id} value={pack.id}>
                  {t(VERTICAL_LABEL_KEYS[pack.id])}
                </option>
              ))}
            </select>
            <p id="config-business-vertical-help" className="meta flush">
              {t("settings.business.verticalHelp")}{" "}
              {t(VERTICAL_DESCRIPTION_KEYS[config.business.verticalId])}
            </p>
          </div>

          <div className="field">
            <label className="label" htmlFor="config-business-address">
              {t("settings.business.address")}
            </label>
            <input
              id="config-business-address"
              className="input"
              value={config.business.address ?? ""}
              disabled={disabled}
              placeholder={t("settings.business.addressPlaceholder")}
              aria-invalid={errorFor("business.address") ? true : undefined}
              aria-describedby={
                errorFor("business.address") ? "err-business-address" : undefined
              }
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.address = value;
                });
              }}
            />
            <FieldError id="err-business-address" message={errorFor("business.address")} />
          </div>

          <div className="field-row">
            <div className="field">
              <label className="label" htmlFor="config-business-maps-url">
                {t("settings.business.mapsUrl")}
              </label>
              <input
                id="config-business-maps-url"
                className="input"
                type="url"
                value={config.business.mapsUrl ?? ""}
                disabled={disabled}
                placeholder={t("settings.business.mapsUrlPlaceholder")}
                aria-invalid={errorFor("business.mapsUrl") ? true : undefined}
                aria-describedby={
                  errorFor("business.mapsUrl") ? "err-business-maps-url" : undefined
                }
                onChange={(event) => {
                  const value = event.target.value;
                  updateConfig((draft) => {
                    draft.business.mapsUrl = value;
                  });
                }}
              />
              <FieldError id="err-business-maps-url" message={errorFor("business.mapsUrl")} />
            </div>

            <div className="field">
              <label className="label" htmlFor="config-business-currency">
                {t("settings.business.currency")}
              </label>
              <select
                id="config-business-currency"
                className="select"
                value={config.business.currency ?? ""}
                disabled={disabled}
                aria-invalid={errorFor("business.currency") ? true : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  updateConfig((draft) => {
                    draft.business.currency = value;
                  });
                }}
              >
                <option value="">—</option>
                {getVerticalPack(config.business.verticalId).currencies.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
              <FieldError id="err-business-currency" message={errorFor("business.currency")} />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="config-business-timezone">
              {t("settings.business.timezone")}
            </label>
            <input
              id="config-business-timezone"
              className="input"
              value={config.business.timezone}
              disabled={disabled}
              placeholder="America/Hermosillo"
              aria-invalid={errorFor("business.timezone") ? true : undefined}
              aria-describedby={
                errorFor("business.timezone")
                  ? "config-timezone-help err-business-timezone"
                  : "config-timezone-help"
              }
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.timezone = value;
                });
              }}
            />
            <p id="config-timezone-help" className="meta flush">
              {t("settings.business.timezoneHelp")}
            </p>
            <FieldError id="err-business-timezone" message={errorFor("business.timezone")} />
          </div>

          <fieldset className="config-subfieldset">
            <legend className="label">{t("settings.business.languages")}</legend>
            <div className="checkbox-list">
              {CONFIG_LOCALES.map((locale) => {
                const checked = config.business.languages.includes(locale);
                const lastOne = checked && config.business.languages.length === 1;
                return (
                  <label className="checkbox-item" key={locale}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled || lastOne}
                      onChange={(event) => toggleLanguage(locale, event.target.checked)}
                    />
                    {t(LOCALE_LABEL_KEYS[locale])}
                  </label>
                );
              })}
            </div>
            <FieldError id="err-business-languages" message={errorFor("business.languages")} />
          </fieldset>

          <div className="field">
            <label className="label" htmlFor="config-default-language">
              {t("settings.business.defaultLanguage")}
            </label>
            <select
              id="config-default-language"
              className="select"
              value={config.business.defaultLanguage}
              disabled={disabled}
              aria-invalid={errorFor("business.defaultLanguage") ? true : undefined}
              aria-describedby={
                errorFor("business.defaultLanguage") ? "err-business-default-language" : undefined
              }
              onChange={(event) => {
                const value = event.target.value as ConfigLocale;
                updateConfig((draft) => {
                  draft.business.defaultLanguage = value;
                });
              }}
            >
              {config.business.languages.map((locale) => (
                <option key={locale} value={locale}>
                  {t(LOCALE_LABEL_KEYS[locale])}
                </option>
              ))}
            </select>
            <FieldError
              id="err-business-default-language"
              message={errorFor("business.defaultLanguage")}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="config-retention-days">
              {t("settings.business.retentionDays")}
            </label>
            <input
              id="config-retention-days"
              type="number"
              min={7}
              max={3650}
              className="input"
              value={Number.isFinite(config.retentionDays) ? config.retentionDays : ""}
              disabled={disabled}
              aria-invalid={errorFor("retentionDays") ? true : undefined}
              aria-describedby={
                errorFor("retentionDays")
                  ? "config-retention-help err-retention-days"
                  : "config-retention-help"
              }
              onChange={(event) => {
                const value = Number(event.target.value);
                updateConfig((draft) => {
                  draft.retentionDays = Number.isFinite(value) ? value : Number.NaN;
                });
              }}
            />
            <p id="config-retention-help" className="meta flush">
              {t("settings.business.retentionHelp")}
            </p>
            <FieldError id="err-retention-days" message={errorFor("retentionDays")} />
          </div>
        </fieldset>
      ),
    },
    {
      id: "whatsapp",
      label: t("settings.nav.whatsapp"),
      help: (
        <HelpTip
          label={t("settings.help.whatsapp.label")}
          title={t("settings.help.whatsapp.title")}
          moreHref="/help#whatsapp"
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
          moreHref="/help#whatsapp"
        >
          {t("settings.help.notifications.body")}
        </HelpTip>
      ),
      description: t("settings.section.notificationsDescription"),
      content: (
        <fieldset className="config-fieldset settings-fieldset">
          <fieldset className="config-subfieldset">
            <legend className="label">{t("settings.notifications.ownerAlertsLegend")}</legend>
            <div className="checkbox-list">
              <label className="checkbox-item">
                <input
                  type="checkbox"
                  checked={config.notifications.ownerAlerts?.enabled ?? false}
                  disabled={disabled}
                  onChange={(event) => {
                    const value = event.target.checked;
                    updateConfig((draft) => {
                      draft.notifications.ownerAlerts = {
                        ...(draft.notifications.ownerAlerts ?? {}),
                        enabled: value,
                      };
                    });
                  }}
                />
                {t("settings.notifications.ownerAlertsEnabled")}
              </label>
            </div>
            <p className="meta flush">{t("settings.notifications.ownerAlertsHelp")}</p>

            <div className="field">
              <label className="label" htmlFor="config-owner-alert-phone">
                {t("settings.notifications.ownerPhone")}
              </label>
              <input
                id="config-owner-alert-phone"
                className="input"
                value={config.notifications.ownerAlerts?.phone ?? ""}
                disabled={disabled}
                placeholder="+521555000000"
                aria-invalid={errorFor("notifications.ownerAlerts.phone") ? true : undefined}
                aria-describedby={
                  errorFor("notifications.ownerAlerts.phone")
                    ? "err-owner-alert-phone"
                    : undefined
                }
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
              <FieldError
                id="err-owner-alert-phone"
                message={errorFor("notifications.ownerAlerts.phone")}
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label className="label" htmlFor="config-owner-alert-template">
                  {t("settings.notifications.templateName")}
                </label>
                <input
                  id="config-owner-alert-template"
                  className="input"
                  value={config.notifications.ownerAlerts?.templateName ?? ""}
                  disabled={disabled}
                  placeholder="owner_alert"
                  aria-invalid={
                    errorFor("notifications.ownerAlerts.templateName") ? true : undefined
                  }
                  aria-describedby={
                    errorFor("notifications.ownerAlerts.templateName")
                      ? "err-owner-alert-template"
                      : undefined
                  }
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
                <FieldError
                  id="err-owner-alert-template"
                  message={errorFor("notifications.ownerAlerts.templateName")}
                />
              </div>

              <div className="field">
                <label className="label" htmlFor="config-owner-alert-language">
                  {t("settings.notifications.templateLanguage")}
                </label>
                <input
                  id="config-owner-alert-language"
                  className="input"
                  value={config.notifications.ownerAlerts?.templateLanguage ?? ""}
                  disabled={disabled}
                  placeholder={t("settings.notifications.templateLanguagePlaceholder")}
                  aria-invalid={
                    errorFor("notifications.ownerAlerts.templateLanguage") ? true : undefined
                  }
                  aria-describedby={
                    errorFor("notifications.ownerAlerts.templateLanguage")
                      ? "err-owner-alert-language"
                      : undefined
                  }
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
                <FieldError
                  id="err-owner-alert-language"
                  message={errorFor("notifications.ownerAlerts.templateLanguage")}
                />
              </div>
            </div>
          </fieldset>
        </fieldset>
      ),
    },
    {
      id: "integraciones",
      label: t("settings.nav.integrations"),
      help: (
        <HelpTip
          label={t("settings.help.integrations.label")}
          title={t("settings.help.integrations.title")}
          moreHref="/help#handoff"
        >
          {t("settings.help.integrations.body")}
        </HelpTip>
      ),
      description: t("settings.section.integrationsDescription"),
      content: (
        <div className="grid gap-4">
          <IntegrationCapabilities config={config} />
          <fieldset className="config-fieldset settings-fieldset">
          <div className="field">
            <label className="label" htmlFor="config-handoff-webhook">
              {t("settings.handoff.webhook")}
            </label>
            <input
              id="config-handoff-webhook"
              className="input"
              type="url"
              value={config.handoff.notifyWebhookUrl ?? ""}
              disabled={disabled}
              placeholder={t("settings.handoff.webhookPlaceholder")}
              aria-invalid={errorFor("handoff.notifyWebhookUrl") ? true : undefined}
              aria-describedby={
                errorFor("handoff.notifyWebhookUrl")
                  ? "err-handoff-webhook"
                  : "config-handoff-help"
              }
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.handoff.notifyWebhookUrl = value;
                });
              }}
            />
            <p id="config-handoff-help" className="meta flush">
              {t("settings.handoff.help")}
            </p>
            {config.handoff.enabled && !config.handoff.notifyWebhookUrl?.trim() ? (
              <p className="meta flush" role="status">
                {t("settings.handoff.webhookRequiredActive")}
              </p>
            ) : null}
            <FieldError id="err-handoff-webhook" message={errorFor("handoff.notifyWebhookUrl")} />
          </div>

          <div className="field">
            <label className="label" htmlFor="config-lead-webhook">
              {t("settings.notifications.leadWebhook")}
            </label>
            <input
              id="config-lead-webhook"
              className="input"
              type="url"
              value={config.notifications.leadWebhookUrl ?? ""}
              disabled={disabled}
              placeholder={t("settings.notifications.leadWebhookPlaceholder")}
              aria-invalid={errorFor("notifications.leadWebhookUrl") ? true : undefined}
              aria-describedby={
                errorFor("notifications.leadWebhookUrl") ? "err-lead-webhook" : undefined
              }
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.notifications.leadWebhookUrl = value;
                });
              }}
            />
            <FieldError
              id="err-lead-webhook"
              message={errorFor("notifications.leadWebhookUrl")}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="config-alert-webhook">
              {t("settings.notifications.alertWebhook")}
            </label>
            <input
              id="config-alert-webhook"
              className="input"
              type="url"
              value={config.notifications.alertWebhookUrl ?? ""}
              disabled={disabled}
              placeholder={t("settings.notifications.alertWebhookPlaceholder")}
              aria-invalid={errorFor("notifications.alertWebhookUrl") ? true : undefined}
              aria-describedby={
                errorFor("notifications.alertWebhookUrl") ? "err-alert-webhook" : undefined
              }
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.notifications.alertWebhookUrl = value;
                });
              }}
            />
            <FieldError
              id="err-alert-webhook"
              message={errorFor("notifications.alertWebhookUrl")}
            />
          </div>
          </fieldset>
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
          moreHref="/help#setup"
        >
          {t("settings.help.advanced.body")}
        </HelpTip>
      ),
      content: (
        <div className="stack">
          <p className="meta flush">{t("settings.advanced.help")}</p>
          <div className="field">
            <label className="label" htmlFor="config-json">
              {t("settings.advanced.label")}
            </label>
            <textarea
              id="config-json"
              className="textarea config-textarea"
              value={jsonText}
              spellCheck={false}
              disabled={pending !== null}
              aria-invalid={jsonError ? true : undefined}
              aria-describedby={jsonError ? "config-json-error" : undefined}
              onChange={(event) => changeJson(event.target.value)}
            />
            {jsonError ? (
              <p id="config-json-error" className="error-text" role="alert">
                {jsonError}
              </p>
            ) : null}
          </div>
          {jsonError ? (
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={pending !== null}
                onClick={discardJson}
              >
                {t("settings.advanced.discardJson")}
              </button>
            </div>
          ) : null}
        </div>
      ),
    }
    );
  }

  return (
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
          <p className="config-status flush" aria-live="polite">
            {settings?.publishedVersion ? (
              <span className="badge badge-published">
                {t("settings.status.publishedVersion", {
                  version: settings.publishedVersion,
                })}
              </span>
            ) : (
              <span className="badge">{t("settings.status.unpublished")}</span>
            )}
            {settings?.draftVersion ? (
              <span className="badge badge-draft">
                {t("settings.status.draftVersion", {
                  version: settings.draftVersion,
                })}
              </span>
            ) : null}
            {dirty ? (
              <span className="badge badge-draft">{t("settings.status.unsaved")}</span>
            ) : null}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={disabled}
            onClick={() => {
              void save(true);
            }}
          >
            {pending === "publish"
              ? t("settings.actions.publishing")
              : t("settings.actions.publish")}
          </button>
          </>
        ) : undefined
      }
      feedback={
        <>
          {!config && loading && !error ? (
            <LoadingState label={t("settings.loading")} variant="block" />
          ) : null}
          {!config && !loading && !error ? (
            <EmptyState description={t("settings.empty")} />
          ) : null}
          {error ? <ErrorState message={error} onRetry={!config ? retrySettings : undefined} /> : null}
          {jsonError ? <ErrorState message={t("settings.jsonErrorBanner")} /> : null}
          <FormErrorSummary
            ref={errorSummaryRef}
            issues={issues}
            title={t("settings.issues.title")}
            ariaLabel={t("settings.issues.aria")}
            formatIssue={(issue) => issueLabel(issue, t)}
          />
          {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}
        </>
      }
    />
  );
}
