"use client";

import { useId, useState } from "react";
import { HelpTip } from "@/components/help/help-tip";
import { useI18n } from "@/components/i18n-provider";
import { useTenantConfigDraft } from "@/components/settings/use-tenant-config";
import { ensurePackHours, type ConfigLocale } from "@/lib/config-model";
import { POLICY_FIELDS } from "@/lib/policy-fields";
import { WEEKDAY_LABELS, packHoursLabel } from "@/lib/schedule-labels";

export function KnowledgeInformation({ locale }: { locale: ConfigLocale }) {
  const { t } = useI18n();
  const formId = useId();
  const [holidaysText, setHolidaysText] = useState<string | null>(null);
  const {
    settings,
    config,
    issues,
    error,
    loading,
    pending,
    dirty,
    notice,
    disabled,
    errorFor,
    updateConfig,
    retrySettings,
    save,
  } = useTenantConfigDraft();

  if (error && !config) {
    return (
      <p role="alert" className="error-text">
        {error}
      </p>
    );
  }
  if (!config) {
    return <p className="muted">{loading ? t("settings.loading") : t("settings.empty")}</p>;
  }

  const hours = ensurePackHours(config);
  const policies = config.policies ?? {};
  const lastSeatingHelpId = `${formId}-last-seating-help`;
  const holidaysHelpId = `${formId}-holidays-help`;
  const policiesHelpId = `${formId}-policies-help`;

  return (
    <div className="stack">
      <div>
        <h2 className="section-title flush">{t("knowledge.information.title")}</h2>
        <p className="meta flush">
          {settings?.draftVersion
            ? t("preview.config.draftVersion", { version: settings.draftVersion })
            : settings?.publishedVersion
              ? t("preview.config.published")
              : t("knowledge.information.help")}
        </p>
        {dirty ? (
          <span className="badge badge-draft">{t("settings.status.unsaved")}</span>
        ) : null}
        <HelpTip
          label={t("knowledge.help.information.label")}
          title={t("knowledge.help.information.title")}
          moreHref="/help#policies"
        >
          {t("knowledge.help.information.body")}
        </HelpTip>
      </div>
      {notice ? (
        <p role="status" className="notice">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : null}
      {issues.length > 0 ? (
        <div role="alert" className="error-box">
          {issues.map((issue) => (
            <p key={`${issue.path}:${issue.message}`} className="flush">
              {issue.path}: {issue.message}
            </p>
          ))}
        </div>
      ) : null}
      <fieldset className="config-fieldset">
        <legend className="config-legend">{t("knowledge.information.hours")}</legend>
        {hours.blocks.map((block, index) => {
          const blockLabel = packHoursLabel(
            config.business.verticalId,
            block.key,
            locale,
          );
          return (
          <div key={`${block.key}:${index}`} className="field">
            <label className="label">
              <input
                type="checkbox"
                checked={block.enabled}
                disabled={disabled}
                onChange={(event) =>
                  updateConfig((draft) => {
                    const nextHours = ensurePackHours(draft);
                    const target = nextHours.blocks[index];
                    if (target) target.enabled = event.target.checked;
                    draft.hours = nextHours;
                  })
                }
              />{" "}
              {blockLabel} · {block.open}–{block.close}
            </label>
            <div className="field-row">
              <label className="label" htmlFor={`${formId}-${index}-open`}>
                {t("knowledge.information.open")}
                <input
                  id={`${formId}-${index}-open`}
                  className="input"
                  type="time"
                  value={block.open}
                  disabled={disabled}
                  onChange={(event) =>
                    updateConfig((draft) => {
                      const nextHours = ensurePackHours(draft);
                      const target = nextHours.blocks[index];
                      if (target) target.open = event.target.value;
                      draft.hours = nextHours;
                    })
                  }
                />
              </label>
              <label className="label" htmlFor={`${formId}-${index}-close`}>
                {t("knowledge.information.close")}
                <input
                  id={`${formId}-${index}-close`}
                  className="input"
                  type="time"
                  value={block.close}
                  disabled={disabled}
                  onChange={(event) =>
                    updateConfig((draft) => {
                      const nextHours = ensurePackHours(draft);
                      const target = nextHours.blocks[index];
                      if (target) target.close = event.target.value;
                      draft.hours = nextHours;
                    })
                  }
                />
              </label>
            </div>
            <div
              className="row"
              role="group"
              aria-label={`${blockLabel} ${t("onboarding.schedule.days")}`}
            >
              {WEEKDAY_LABELS.map((day) => (
                <label key={day.key} className="label">
                  <input
                    type="checkbox"
                    checked={block.days.includes(day.key as never)}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig((draft) => {
                        const nextHours = ensurePackHours(draft);
                        const target = nextHours.blocks[index];
                        if (!target) return;
                        if (event.target.checked) {
                          if (!target.days.includes(day.key as never)) {
                            target.days = [...target.days, day.key as never];
                          }
                        } else {
                          target.days = target.days.filter((value) => value !== day.key);
                        }
                        draft.hours = nextHours;
                      })
                    }
                  />
                  <span aria-hidden="true">{day.labels[locale]}</span>
                  <span className="sr-only">{day.fullLabels[locale]}</span>
                </label>
              ))}
            </div>
            {errorFor("hours.blocks") ? (
              <p className="error-text">{errorFor("hours.blocks")}</p>
            ) : null}
          </div>
          );
        })}
        <div className="field">
          <label className="label" htmlFor={`${formId}-last-seating`}>
            {t("knowledge.information.lastSeating")}
          </label>
          <input
            id={`${formId}-last-seating`}
            className="input"
            type="number"
            min={0}
            max={240}
            value={hours.lastSeatingMinutesBeforeClose}
            disabled={disabled}
            aria-describedby={lastSeatingHelpId}
            onChange={(event) =>
              updateConfig((draft) => {
                const nextHours = ensurePackHours(draft);
                nextHours.lastSeatingMinutesBeforeClose = Number(event.target.value) || 0;
                draft.hours = nextHours;
              })
            }
          />
          <p id={lastSeatingHelpId} className="meta flush">
            {t("knowledge.information.lastSeatingHelp")}
          </p>
        </div>
        <div className="field">
          <label className="label" htmlFor={`${formId}-holidays`}>
            {t("knowledge.information.holidays")}
          </label>
          <textarea
            id={`${formId}-holidays`}
            className="textarea"
            value={holidaysText ?? hours.holidayClosures.join("\n")}
            disabled={disabled}
            aria-describedby={holidaysHelpId}
            placeholder="2026-12-25"
            onChange={(event) => setHolidaysText(event.target.value)}
            onBlur={() => {
              if (holidaysText === null) return;
              const text = holidaysText;
              setHolidaysText(null);
              updateConfig((draft) => {
                const nextHours = ensurePackHours(draft);
                nextHours.holidayClosures = text
                  .split(/\r?\n/)
                  .map((value) => value.trim())
                  .filter(Boolean);
                draft.hours = nextHours;
              });
            }}
          />
          <p id={holidaysHelpId} className="meta flush">
            {t("knowledge.information.holidaysHelp")}
          </p>
        </div>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">{t("knowledge.information.policies")}</legend>
        <p id={policiesHelpId} className="meta flush">
          {t("knowledge.information.policiesHelp")}
        </p>
        <div className="field">
          <label className="label" htmlFor={`${formId}-reservations`}>
            {t("knowledge.information.policy.reservations")}
          </label>
          <select
            id={`${formId}-reservations`}
            className="select"
            value={policies.reservations ?? ""}
            disabled={disabled}
            onChange={(event) => {
              const value = event.target.value as
                | "recommended"
                | "required"
                | "walk_in_only"
                | "";
              updateConfig((draft) => {
                draft.policies = {
                  ...(draft.policies ?? {}),
                  reservations: value || undefined,
                };
              });
            }}
          >
            <option value="">—</option>
            <option value="recommended">{t("onboarding.schedule.policy.recommended")}</option>
            <option value="required">{t("onboarding.schedule.policy.required")}</option>
            <option value="walk_in_only">{t("onboarding.schedule.policy.walk_in_only")}</option>
          </select>
          {errorFor("policies.reservations") ? (
            <p className="error-text">{errorFor("policies.reservations")}</p>
          ) : null}
        </div>
        {POLICY_FIELDS.map((field) => {
          const fieldError = errorFor(`policies.${field.key}`);
          const errorId = `${formId}-${field.key}-error`;
          return (
            <div className="field" key={field.key}>
              <label className="label" htmlFor={`${formId}-${field.key}`}>
                {t(field.labelKey)}
              </label>
              <textarea
                id={`${formId}-${field.key}`}
                className="textarea"
                value={policies[field.key] ?? ""}
                placeholder={t(field.placeholderKey)}
                disabled={disabled}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={
                  fieldError ? `${policiesHelpId} ${errorId}` : policiesHelpId
                }
                onChange={(event) =>
                  updateConfig((draft) => {
                    draft.policies = {
                      ...(draft.policies ?? {}),
                      [field.key]: event.target.value,
                    };
                  })
                }
              />
              {fieldError ? (
                <p id={errorId} className="error-text">
                  {fieldError}
                </p>
              ) : null}
            </div>
          );
        })}
      </fieldset>

      <div className="row action-row">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled}
          onClick={() => void save(false)}
        >
          {pending === "draft" ? t("settings.actions.savingDraft") : t("settings.actions.saveDraft")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled}
          onClick={() => void save(true)}
        >
          {pending === "publish" ? t("settings.actions.publishing") : t("settings.actions.publish")}
        </button>
      </div>
    </div>
  );
}
