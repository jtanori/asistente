"use client";

import { useId, useState } from "react";
import { HelpTip } from "@/components/help/help-tip";
import { useI18n } from "@/components/i18n-provider";
import { useTenantConfigDraft } from "@/components/settings/use-tenant-config";
import { ensurePackHours, type ConfigLocale } from "@/lib/config-model";
import type { MessageKey } from "@/lib/i18n";

const POLICY_FIELDS: Array<{
  key:
    | "lateArrival"
    | "cancellation"
    | "pets"
    | "children"
    | "dressCode"
    | "takeoutDelivery"
    | "parking"
    | "accessibility";
  labelKey: MessageKey;
}> = [
  { key: "lateArrival", labelKey: "knowledge.information.policy.lateArrival" },
  { key: "cancellation", labelKey: "knowledge.information.policy.cancellation" },
  { key: "pets", labelKey: "knowledge.information.policy.pets" },
  { key: "children", labelKey: "knowledge.information.policy.children" },
  { key: "dressCode", labelKey: "knowledge.information.policy.dressCode" },
  { key: "takeoutDelivery", labelKey: "knowledge.information.policy.takeoutDelivery" },
  { key: "parking", labelKey: "knowledge.information.policy.parking" },
  { key: "accessibility", labelKey: "knowledge.information.policy.accessibility" },
];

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
        <HelpTip
          label={t("knowledge.help.information.label")}
          title={t("knowledge.help.information.title")}
          moreHref="/help#policies"
        >
          {t("knowledge.help.information.body")}
        </HelpTip>
      </div>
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
        {hours.blocks.map((block, index) => (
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
              {block.key} · {block.open}–{block.close}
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
            <div className="row" role="group" aria-label={`${block.key} ${t("onboarding.schedule.days")}`}>
              {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => (
                <label key={day} className="label">
                  <input
                    type="checkbox"
                    checked={block.days.includes(day as never)}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig((draft) => {
                        const nextHours = ensurePackHours(draft);
                        const target = nextHours.blocks[index];
                        if (!target) return;
                        if (event.target.checked) {
                          if (!target.days.includes(day as never)) {
                            target.days = [...target.days, day as never];
                          }
                        } else {
                          target.days = target.days.filter((value) => value !== day);
                        }
                        draft.hours = nextHours;
                      })
                    }
                  />
                  {day}
                </label>
              ))}
            </div>
            {errorFor("hours.blocks") ? (
              <p className="error-text">{errorFor("hours.blocks")}</p>
            ) : null}
          </div>
        ))}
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
            onChange={(event) =>
              updateConfig((draft) => {
                const nextHours = ensurePackHours(draft);
                nextHours.lastSeatingMinutesBeforeClose = Number(event.target.value) || 0;
                draft.hours = nextHours;
              })
            }
          />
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
        </div>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">{t("knowledge.information.policies")}</legend>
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
        {POLICY_FIELDS.map((field) => (
          <div className="field" key={field.key}>
            <label className="label" htmlFor={`${formId}-${field.key}`}>
              {t(field.labelKey)}
            </label>
            <textarea
              id={`${formId}-${field.key}`}
              className="textarea"
              value={policies[field.key] ?? ""}
              disabled={disabled}
              onChange={(event) =>
                updateConfig((draft) => {
                  draft.policies = {
                    ...(draft.policies ?? {}),
                    [field.key]: event.target.value,
                  };
                })
              }
            />
          </div>
        ))}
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
