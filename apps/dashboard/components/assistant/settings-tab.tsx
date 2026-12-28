"use client";

import { useEffect, useRef } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useI18n } from "@/components/i18n-provider";
import {
  EmptyState,
  ErrorState,
  FormErrorSummary,
  InlineNotice,
  LoadingState,
} from "@/components/ui";
import {
  issueLabel,
  type AssistantFallback,
  type AssistantTone,
  type LeadField,
} from "@/lib/config-model";
import type { MessageKey } from "@/lib/i18n";
import { useTenantConfigDraft } from "@/components/settings/use-tenant-config";

const TONE_OPTIONS: Array<{ value: AssistantTone; labelKey: MessageKey }> = [
  { value: "friendly", labelKey: "config.tone.friendly" },
  { value: "formal", labelKey: "config.tone.formal" },
  { value: "concise", labelKey: "config.tone.concise" },
];

const FALLBACK_OPTIONS: Array<{ value: AssistantFallback; labelKey: MessageKey }> = [
  { value: "human_handoff", labelKey: "config.fallback.humanHandoff" },
  { value: "polite_decline", labelKey: "config.fallback.politeDecline" },
];

const MODULE_OPTIONS: Array<{
  key: keyof import("@/lib/config-model").TenantConfig["modules"];
  labelKey: MessageKey;
}> = [
  { key: "faq", labelKey: "config.module.faq" },
  { key: "leadCapture", labelKey: "config.module.leadCapture" },
  { key: "humanHandoff", labelKey: "config.module.humanHandoff" },
  { key: "vacationRental", labelKey: "config.module.vacationRental" },
  { key: "tours", labelKey: "config.module.tours" },
  { key: "restaurant", labelKey: "config.module.restaurant" },
];

const LEAD_FIELD_OPTIONS: Array<{ key: LeadField; labelKey: MessageKey }> = [
  { key: "name", labelKey: "leadField.name" },
  { key: "service", labelKey: "leadField.service" },
  { key: "date", labelKey: "leadField.date" },
  { key: "partySize", labelKey: "leadField.partySize" },
];

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="error-text">
      {message}
    </p>
  );
}

export function SettingsTab() {
  const { t } = useI18n();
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
    return (
      <div className="stack">
        <ErrorState message={error} onRetry={retrySettings} />
      </div>
    );
  }

  if (!config) {
    return loading ? (
      <LoadingState label={t("settings.loading")} variant="block" />
    ) : (
      <EmptyState description={t("settings.empty")} />
    );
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

  return (
    <div className="stack">
      <div className="row-between">
        <div className="config-heading">
          <p className="muted flush">{t("settings.description")}</p>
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
        </div>
        <Link className="btn btn-secondary" href="/settings">
          {t("settings.title")}
        </Link>
      </div>

      {error ? <ErrorState message={error} /> : null}

      <FormErrorSummary
        ref={errorSummaryRef}
        issues={issues}
        title={t("settings.issues.title")}
        ariaLabel={t("settings.issues.aria")}
        formatIssue={(issue) => issueLabel(issue, t)}
      />

      <fieldset className="config-fieldset">
        <legend className="config-legend">{t("settings.section.replies")}</legend>

        <div className="checkbox-list">
          <label className="checkbox-item">
            <input
              type="checkbox"
              checked={config.assistant.enabled}
              disabled={disabled}
              onChange={(event) => {
                const value = event.target.checked;
                updateConfig((draft) => {
                  draft.assistant.enabled = value;
                });
              }}
            />
            {t("settings.assistant.enabled")}
          </label>
          <label className="checkbox-item">
            <input
              type="checkbox"
              checked={config.assistant.autoReplyEnabled}
              disabled={disabled}
              onChange={(event) => {
                const value = event.target.checked;
                updateConfig((draft) => {
                  draft.assistant.autoReplyEnabled = value;
                });
              }}
            />
            {t("settings.assistant.autoReply")}
          </label>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="config-assistant-tone">
              {t("settings.assistant.tone")}
            </label>
            <select
              id="config-assistant-tone"
              className="select"
              value={config.assistant.tone}
              disabled={disabled}
              onChange={(event) => {
                const value = event.target.value as AssistantTone;
                updateConfig((draft) => {
                  draft.assistant.tone = value;
                });
              }}
            >
              {TONE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="label" htmlFor="config-assistant-fallback">
              {t("settings.assistant.fallback")}
            </label>
            <select
              id="config-assistant-fallback"
              className="select"
              value={config.assistant.fallback}
              disabled={disabled}
              aria-invalid={errorFor("assistant.fallback") ? true : undefined}
              aria-describedby={errorFor("assistant.fallback") ? "err-assistant-fallback" : undefined}
              onChange={(event) => {
                const value = event.target.value as AssistantFallback;
                updateConfig((draft) => {
                  draft.assistant.fallback = value;
                });
              }}
            >
              {FALLBACK_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
            <FieldError id="err-assistant-fallback" message={errorFor("assistant.fallback")} />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="config-max-reply-length">
            {t("settings.assistant.maxReplyLength")}
          </label>
          <input
            id="config-max-reply-length"
            type="number"
            min={100}
            max={4000}
            className="input"
            value={
              Number.isFinite(config.assistant.maxReplyLength)
                ? config.assistant.maxReplyLength
                : ""
            }
            disabled={disabled}
            aria-invalid={errorFor("assistant.maxReplyLength") ? true : undefined}
            aria-describedby="err-assistant-max-reply-length"
            onChange={(event) => {
              const value = Number(event.target.value);
              updateConfig((draft) => {
                draft.assistant.maxReplyLength = Number.isFinite(value) ? value : Number.NaN;
              });
            }}
          />
          <FieldError
            id="err-assistant-max-reply-length"
            message={errorFor("assistant.maxReplyLength")}
          />
        </div>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">{t("settings.section.capabilities")}</legend>
        <div className="checkbox-list">
          {MODULE_OPTIONS.map((option) => (
            <label className="checkbox-item" key={option.key}>
              <input
                type="checkbox"
                checked={config.modules[option.key]}
                disabled={disabled}
                aria-invalid={errorFor(`modules.${option.key}`) ? true : undefined}
                aria-describedby={
                  errorFor(`modules.${option.key}`)
                    ? `err-modules-${option.key}`
                    : undefined
                }
                onChange={(event) => {
                  const value = event.target.checked;
                  updateConfig((draft) => {
                    draft.modules[option.key] = value;
                  });
                }}
              />
              {t(option.labelKey)}
            </label>
          ))}
        </div>
        {MODULE_OPTIONS.map((option) => (
          <FieldError
            key={`err-${option.key}`}
            id={`err-modules-${option.key}`}
            message={errorFor(`modules.${option.key}`)}
          />
        ))}

        <fieldset className="config-subfieldset">
          <legend className="label">{t("settings.leadFieldsLegend")}</legend>
          <div className="checkbox-list">
            {LEAD_FIELD_OPTIONS.map((option) => (
              <label className="checkbox-item" key={option.key}>
                <input
                  type="checkbox"
                  checked={config.lead.requiredFields.includes(option.key)}
                  disabled={disabled}
                  onChange={(event) => toggleLeadField(option.key, event.target.checked)}
                />
                {t(option.labelKey)}
              </label>
            ))}
          </div>
          <FieldError id="err-lead-required-fields" message={errorFor("lead.requiredFields")} />
        </fieldset>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">{t("settings.section.handoff")}</legend>

        <div className="checkbox-list">
          <label className="checkbox-item">
            <input
              type="checkbox"
              checked={config.handoff.enabled}
              disabled={disabled}
              aria-invalid={errorFor("handoff.enabled") ? true : undefined}
              onChange={(event) => {
                const value = event.target.checked;
                updateConfig((draft) => {
                  draft.handoff.enabled = value;
                });
              }}
            />
            {t("settings.handoff.enabled")}
          </label>
          <label className="checkbox-item">
            <input
              type="checkbox"
              checked={config.handoff.businessHoursOnly}
              disabled={disabled}
              onChange={(event) => {
                const value = event.target.checked;
                updateConfig((draft) => {
                  draft.handoff.businessHoursOnly = value;
                });
              }}
            />
            {t("settings.handoff.businessHoursOnly")}
          </label>
        </div>

        <p className="meta flush">
          {t("settings.handoff.help")}{" "}
          <Link href="/settings#integraciones">{t("settings.nav.integrations")}</Link>
        </p>
        <FieldError id="err-handoff-enabled" message={errorFor("handoff.enabled")} />
      </fieldset>

      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      <div className="row action-row">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled}
          onClick={() => {
            void save(false);
          }}
        >
          {pending === "draft" ? t("settings.actions.savingDraft") : t("settings.actions.saveDraft")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled}
          onClick={() => {
            void save(true);
          }}
        >
          {pending === "publish" ? t("settings.actions.publishing") : t("settings.actions.publish")}
        </button>
      </div>
    </div>
  );
}
