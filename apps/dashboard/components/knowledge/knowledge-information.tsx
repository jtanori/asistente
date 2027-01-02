"use client";

import { useId, useState } from "react";
import { HelpTip } from "@/components/help/help-tip";
import { useI18n } from "@/components/i18n-provider";
import { useTenantConfigDraft } from "@/components/settings/use-tenant-config";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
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
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>{error}</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={retrySettings}
          >
            {t("common.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (!config) {
    return (
      <p className="text-sm text-muted-foreground">
        {loading ? t("settings.loading") : t("settings.empty")}
      </p>
    );
  }

  const hours = ensurePackHours(config);
  const policies = config.policies ?? {};
  const lastSeatingHelpId = `${formId}-last-seating-help`;
  const holidaysHelpId = `${formId}-holidays-help`;
  const policiesHelpId = `${formId}-policies-help`;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="grid gap-1">
            <span className="text-sm font-semibold text-foreground">
              {t("knowledge.information.title")}
            </span>
            <p className="text-xs text-muted-foreground">
              {settings?.draftVersion
                ? t("preview.config.draftVersion", {
                    version: settings.draftVersion,
                  })
                : settings?.publishedVersion
                  ? t("preview.config.published")
                  : t("knowledge.information.help")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dirty ? (
              <Badge variant="warningSoft" className="rounded-md">
                {t("settings.status.unsaved")}
              </Badge>
            ) : null}
            <HelpTip
              label={t("knowledge.help.information.label")}
              title={t("knowledge.help.information.title")}
              moreHref="/help#knowledge-information"
            >
              {t("knowledge.help.information.body")}
            </HelpTip>
          </div>
        </div>
      </div>
      {notice ? (
        <Alert variant="success">
          <AlertDescription className="text-foreground">
            {notice}
          </AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription>
            <ul className="grid list-disc gap-1 pl-4">
              {issues.map((issue, index) => (
                <li key={`${issue.path}:${issue.message}:${index}`}>
                  {issue.path}: {issue.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
      <fieldset className="grid min-w-0 gap-4 rounded-lg border border-border bg-card p-4">
        <legend className="px-1 text-sm font-semibold text-foreground">
          {t("knowledge.information.hours")}
        </legend>
        {hours.blocks.map((block, index) => {
          const blockLabel = packHoursLabel(
            config.business.verticalId,
            block.key,
            locale,
          );
          return (
            <div
              key={`${block.key}:${index}`}
              className="grid gap-3 rounded-md border border-border-subtle bg-inset p-3"
            >
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={block.enabled}
                  disabled={disabled}
                  onCheckedChange={(value) =>
                    updateConfig((draft) => {
                      const nextHours = ensurePackHours(draft);
                      const target = nextHours.blocks[index];
                      if (target) target.enabled = value === true;
                      draft.hours = nextHours;
                    })
                  }
                />
                {blockLabel} · {block.open}–{block.close}
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor={`${formId}-${index}-open`}>
                    {t("knowledge.information.open")}
                  </Label>
                  <Input
                    id={`${formId}-${index}-open`}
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
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor={`${formId}-${index}-close`}>
                    {t("knowledge.information.close")}
                  </Label>
                  <Input
                    id={`${formId}-${index}-close`}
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
                </div>
              </div>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label={`${blockLabel} ${t("onboarding.schedule.days")}`}
              >
                {WEEKDAY_LABELS.map((day) => (
                  <label
                    key={day.key}
                    className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs"
                  >
                    <Checkbox
                      checked={block.days.includes(day.key as never)}
                      disabled={disabled}
                      onCheckedChange={(value) =>
                        updateConfig((draft) => {
                          const nextHours = ensurePackHours(draft);
                          const target = nextHours.blocks[index];
                          if (!target) return;
                          if (value === true) {
                            if (!target.days.includes(day.key as never)) {
                              target.days = [...target.days, day.key as never];
                            }
                          } else {
                            target.days = target.days.filter(
                              (item) => item !== day.key,
                            );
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
                <p className="text-xs text-destructive">
                  {errorFor("hours.blocks")}
                </p>
              ) : null}
            </div>
          );
        })}
        <div className="grid gap-1.5">
          <Label htmlFor={`${formId}-last-seating`}>
            {t("knowledge.information.lastSeating")}
          </Label>
          <Input
            id={`${formId}-last-seating`}
            type="number"
            min={0}
            max={240}
            value={hours.lastSeatingMinutesBeforeClose}
            disabled={disabled}
            aria-describedby={lastSeatingHelpId}
            onChange={(event) =>
              updateConfig((draft) => {
                const nextHours = ensurePackHours(draft);
                nextHours.lastSeatingMinutesBeforeClose =
                  Number(event.target.value) || 0;
                draft.hours = nextHours;
              })
            }
          />
          <p id={lastSeatingHelpId} className="text-xs text-muted-foreground">
            {t("knowledge.information.lastSeatingHelp")}
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${formId}-holidays`}>
            {t("knowledge.information.holidays")}
          </Label>
          <Textarea
            id={`${formId}-holidays`}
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
          <p id={holidaysHelpId} className="text-xs text-muted-foreground">
            {t("knowledge.information.holidaysHelp")}
          </p>
        </div>
      </fieldset>

      <fieldset className="grid min-w-0 gap-4 rounded-lg border border-border bg-card p-4">
        <legend className="px-1 text-sm font-semibold text-foreground">
          {t("knowledge.information.policies")}
        </legend>
        <p id={policiesHelpId} className="text-xs text-muted-foreground">
          {t("knowledge.information.policiesHelp")}
        </p>
        <div className="grid gap-1.5">
          <Label htmlFor={`${formId}-reservations`}>
            {t("knowledge.information.policy.reservations")}
          </Label>
          <SelectField
            id={`${formId}-reservations`}
            value={policies.reservations ?? ""}
            disabled={disabled}
            options={[
              { value: "", label: "—" },
              {
                value: "recommended",
                label: t("onboarding.schedule.policy.recommended"),
              },
              {
                value: "required",
                label: t("onboarding.schedule.policy.required"),
              },
              {
                value: "walk_in_only",
                label: t("onboarding.schedule.policy.walk_in_only"),
              },
            ]}
            onValueChange={(value) => {
              const next = value as
                | "recommended"
                | "required"
                | "walk_in_only"
                | "";
              updateConfig((draft) => {
                draft.policies = {
                  ...(draft.policies ?? {}),
                  reservations: next || undefined,
                };
              });
            }}
          />
          {errorFor("policies.reservations") ? (
            <p className="text-xs text-destructive">
              {errorFor("policies.reservations")}
            </p>
          ) : null}
        </div>
        {POLICY_FIELDS.map((field) => {
          const fieldError = errorFor(`policies.${field.key}`);
          const errorId = `${formId}-${field.key}-error`;
          return (
            <div className="grid gap-1.5" key={field.key}>
              <Label htmlFor={`${formId}-${field.key}`}>
                {t(field.labelKey)}
              </Label>
              <Textarea
                id={`${formId}-${field.key}`}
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
                <p id={errorId} className="text-xs text-destructive">
                  {fieldError}
                </p>
              ) : null}
            </div>
          );
        })}
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          loading={pending === "draft"}
          onClick={() => void save(false)}
        >
          {pending === "draft"
            ? t("settings.actions.savingDraft")
            : t("settings.actions.saveDraft")}
        </Button>
        <Button
          type="button"
          disabled={disabled}
          loading={pending === "publish"}
          onClick={() => void save(true)}
        >
          {pending === "publish"
            ? t("settings.actions.publishing")
            : t("settings.actions.publish")}
        </Button>
      </div>
    </div>
  );
}
