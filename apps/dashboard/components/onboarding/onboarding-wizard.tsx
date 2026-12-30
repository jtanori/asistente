"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth } from "@/components/app-shell-provider";
import { PreviewTab } from "@/components/assistant/preview-tab";
import { HelpTip } from "@/components/help/help-tip";
import { LockedSafetyRules } from "@/components/assistant/locked-safety-rules";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import {
  useUnsavedChanges,
  useUnsavedChangesGuard,
} from "@/components/unsaved-changes-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getVerticalPack, type VerticalId } from "@ab/config";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  CONFIG_LOCALES,
  VERTICAL_OPTIONS,
  applyVerticalSelection,
  buildPayload,
  configKey,
  ensurePackHours,
  isHandoffWebhookMissing,
  issueLabel,
  normalizeLoadedConfig,
  setAssistantFallback,
  setHandoffEnabled,
  setModuleEnabled,
  validateClient,
  type AssistantFallback,
  type AssistantTone,
  type ConfigLocale,
  type LeadField,
  type TenantConfig,
} from "@/lib/config-model";
import type { MessageKey, Translator } from "@/lib/i18n";
import { POLICY_FIELDS } from "@/lib/policy-fields";
import { clearAllKnowledgeDrafts } from "@/lib/knowledge-draft";
import { hardNavigate } from "@/lib/navigation";
import {
  ONBOARDING_STEPS,
  deriveOnboardingSteps,
  onboardingStepIdFromNumber,
  onboardingStepNumber,
  type OnboardingStepId,
} from "@/lib/onboarding-progress";
import type {
  ApiIssue,
  DashboardHealth,
  KnowledgeItem,
  SettingsResponse,
} from "@/lib/types";
import {
  OnboardingErrorState,
  OnboardingErrorSummary,
  OnboardingFieldError,
  OnboardingLoading,
  OnboardingNotice,
  StatusBadge,
} from "./onboarding-ui";

const CONFIG_STEP_IDS: ReadonlySet<OnboardingStepId> = new Set([
  "business",
  "schedule",
  "behavior",
]);

const RESERVATION_POLICY_OPTIONS: Array<{
  value: "recommended" | "required" | "walk_in_only";
  labelKey: MessageKey;
}> = [
  { value: "recommended", labelKey: "onboarding.schedule.policy.recommended" },
  { value: "required", labelKey: "onboarding.schedule.policy.required" },
  { value: "walk_in_only", labelKey: "onboarding.schedule.policy.walk_in_only" },
];

const WEEKDAY_LABELS: ReadonlyArray<{
  key: string;
  labels: Record<ConfigLocale, string>;
}> = [
  { key: "mon", labels: { es: "L", en: "M" } },
  { key: "tue", labels: { es: "M", en: "T" } },
  { key: "wed", labels: { es: "M", en: "W" } },
  { key: "thu", labels: { es: "J", en: "T" } },
  { key: "fri", labels: { es: "V", en: "F" } },
  { key: "sat", labels: { es: "S", en: "S" } },
  { key: "sun", labels: { es: "D", en: "S" } },
];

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

const LEAD_FIELD_OPTIONS: Array<{ key: LeadField; labelKey: MessageKey }> = [
  { key: "name", labelKey: "leadField.name" },
  { key: "service", labelKey: "leadField.service" },
  { key: "date", labelKey: "leadField.date" },
  { key: "time", labelKey: "leadField.time" },
  { key: "partySize", labelKey: "leadField.partySize" },
];

const LOCALE_LABEL_KEYS: Record<ConfigLocale, MessageKey> = {
  es: "config.locale.es",
  en: "config.locale.en",
};

function tryStorageKey(
  tenantId: string | undefined,
  userId: string | undefined,
): string | null {
  if (!tenantId || !userId) return null;
  return `onboarding.try.${tenantId}.${userId}`;
}

function readTryDone(key: string | null): boolean {
  if (!key || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function toggleChecked(value: boolean | "indeterminate"): boolean {
  return value === true;
}

function toggleLanguage(
  config: TenantConfig,
  locale: ConfigLocale,
  checked: boolean,
): TenantConfig {
  const next = structuredClone(config);
  const current = next.business.languages;
  if (checked) {
    if (!current.includes(locale)) next.business.languages = [...current, locale];
    if (!next.business.languages.includes(next.business.defaultLanguage)) {
      next.business.defaultLanguage = locale;
    }
  } else {
    const remaining = current.filter((value) => value !== locale);
    if (remaining.length === 0) return next;
    next.business.languages = remaining;
    if (!remaining.includes(next.business.defaultLanguage)) {
      next.business.defaultLanguage = remaining[0] ?? "es";
    }
  }
  return next;
}

function toggleLeadField(
  config: TenantConfig,
  field: LeadField,
  checked: boolean,
): TenantConfig {
  const next = structuredClone(config);
  const current = next.lead.requiredFields;
  if (checked) {
    if (!current.includes(field)) next.lead.requiredFields = [...current, field];
  } else {
    next.lead.requiredFields = current.filter((value) => value !== field);
  }
  return next;
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      role="group"
      aria-labelledby={titleId}
      className="grid min-w-0 gap-4 rounded-xl border border-border bg-background/60 p-4"
    >
      <p id={titleId} className="text-sm font-semibold text-foreground">
        {title}
      </p>
      {children}
    </section>
  );
}

function BusinessStep({
  config,
  updateConfig,
  errorFor,
  saving,
  t,
}: {
  config: TenantConfig;
  updateConfig: (mutator: (draft: TenantConfig) => void) => void;
  errorFor: (path: string) => string | undefined;
  saving: boolean;
  t: Translator;
}) {
  const { locale } = useI18n();
  const languagesLabelId = useId();
  return (
    <>
      <SectionCard title={t("settings.section.business")}>
        <FormField
          label={t("settings.business.name")}
          error={errorFor("business.name")}
          required
        >
          <Input
            value={config.business.name}
            disabled={saving}
            onChange={(event) => {
              const value = event.target.value;
              updateConfig((draft) => {
                draft.business.name = value;
              });
            }}
          />
        </FormField>

        <FormField
          label={t("settings.business.verticalId")}
          hint={`${t("onboarding.business.verticalHelp")} ${
            getVerticalPack(config.business.verticalId).description[locale]
          } ${
            getVerticalPack(config.business.verticalId).vocabulary
              ? t("settings.business.packVocabulary", {
                  leads:
                    getVerticalPack(config.business.verticalId).vocabulary
                      .leads[locale],
                  catalog:
                    getVerticalPack(config.business.verticalId).vocabulary
                      .catalog[locale],
                })
              : ""
          }`}
        >
          <Select
            value={config.business.verticalId}
            disabled={saving}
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
                {pack.name[locale]}
              </option>
            ))}
          </Select>
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={t("onboarding.business.address")}
            error={errorFor("business.address")}
            required={config.business.verticalId === "restaurant"}
          >
            <Input
              value={config.business.address ?? ""}
              disabled={saving}
              placeholder={t("settings.business.addressPlaceholder")}
              onChange={(event) => {
                const value = event.target.value;
                updateConfig((draft) => {
                  draft.business.address = value;
                });
              }}
            />
          </FormField>
          <FormField label={t("onboarding.business.currency")}>
            <Select
              value={config.business.currency ?? ""}
              disabled={saving}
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
            </Select>
          </FormField>
        </div>

        <FormField
          label={t("settings.business.timezone")}
          hint={t("settings.business.timezoneHelp")}
          error={errorFor("business.timezone")}
          required
        >
          <Input
            value={config.business.timezone}
            disabled={saving}
            placeholder="America/Hermosillo"
            onChange={(event) => {
              const value = event.target.value;
              updateConfig((draft) => {
                draft.business.timezone = value;
              });
            }}
          />
        </FormField>

        <div
          role="group"
          aria-labelledby={languagesLabelId}
          className="grid min-w-0 gap-2"
        >
          <p
            id={languagesLabelId}
            className="text-sm font-medium leading-none"
          >
            {t("settings.business.languages")}
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {CONFIG_LOCALES.map((locale) => {
              const checked = config.business.languages.includes(locale);
              const lastOne =
                checked && config.business.languages.length === 1;
              const inputId = `onboarding-language-${locale}`;
              return (
                <label
                  key={locale}
                  htmlFor={inputId}
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <Checkbox
                    id={inputId}
                    checked={checked}
                    disabled={saving || lastOne}
                    onCheckedChange={(value) =>
                      updateConfig((draft) => {
                        const toggled = toggleLanguage(
                          draft,
                          locale,
                          toggleChecked(value),
                        );
                        draft.business = toggled.business;
                      })
                    }
                  />
                  <span>{t(LOCALE_LABEL_KEYS[locale])}</span>
                </label>
              );
            })}
          </div>
          <OnboardingFieldError
            id="err-onboarding-business-languages"
            message={errorFor("business.languages")}
          />
        </div>

        <FormField
          label={t("settings.business.defaultLanguage")}
          error={errorFor("business.defaultLanguage")}
        >
          <Select
            value={config.business.defaultLanguage}
            disabled={saving}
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
          </Select>
        </FormField>
      </SectionCard>

    </>
  );
}

function ScheduleStep({
  config,
  locale,
  updateConfig,
  errorFor,
  saving,
  t,
}: {
  config: TenantConfig;
  locale: ConfigLocale;
  updateConfig: (mutator: (draft: TenantConfig) => void) => void;
  errorFor: (path: string) => string | undefined;
  saving: boolean;
  t: Translator;
}) {
  const hours = ensurePackHours(config);
  const pack = getVerticalPack(config.business.verticalId);
  const labelByKey = new Map(pack.hoursBlocks.map((block) => [block.key, block.label]));
  const reservations = config.policies?.reservations;
  return (
    <div className="grid gap-4">
      <HelpTip
        label={t("onboarding.help.schedule.label")}
        title={t("onboarding.help.schedule.title")}
        moreHref="/help#policies"
      >
        {t("onboarding.help.schedule.body")}
      </HelpTip>
      <SectionCard title={t("onboarding.schedule.blocks")}>
        <div className="grid gap-3">
          {hours.blocks.map((block, index) => {
            const blockLabel = labelByKey.get(block.key);
            const label = blockLabel ? blockLabel[locale] : block.key;
            return (
              <div
                key={block.key}
                className="grid gap-3 rounded-xl border border-border bg-background/60 p-3"
              >
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={block.enabled}
                    disabled={saving}
                    onCheckedChange={(value) =>
                      updateConfig((draft) => {
                        const nextHours = ensurePackHours(draft);
                        const target = nextHours.blocks[index];
                        if (target) target.enabled = value === true;
                        draft.hours = nextHours;
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label={`${label} · ${t("onboarding.schedule.open")}`}>
                    <Input
                      type="time"
                      value={block.open}
                      disabled={saving}
                      onChange={(event) =>
                        updateConfig((draft) => {
                          const nextHours = ensurePackHours(draft);
                          const target = nextHours.blocks[index];
                          if (target) target.open = event.target.value;
                          draft.hours = nextHours;
                        })
                      }
                    />
                  </FormField>
                  <FormField label={`${label} · ${t("onboarding.schedule.close")}`}>
                    <Input
                      type="time"
                      value={block.close}
                      disabled={saving}
                      onChange={(event) =>
                        updateConfig((draft) => {
                          const nextHours = ensurePackHours(draft);
                          const target = nextHours.blocks[index];
                          if (target) target.close = event.target.value;
                          draft.hours = nextHours;
                        })
                      }
                    />
                  </FormField>
                </div>
                <div
                  role="group"
                  aria-label={`${label} · ${t("onboarding.schedule.days")}`}
                  className="flex flex-wrap gap-2"
                >
                  {WEEKDAY_LABELS.map((day) => {
                    const checked = block.days.includes(day.key as never);
                    return (
                      <label
                        key={day.key}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs"
                      >
                        <Checkbox
                          checked={checked}
                          disabled={saving}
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
                                target.days = target.days.filter((item) => item !== day.key);
                              }
                              draft.hours = nextHours;
                            })
                          }
                        />
                        <span aria-hidden="true">{day.labels[locale]}</span>
                        <span className="sr-only">{day.key}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <FormField label={t("onboarding.schedule.lastSeating")}>
          <Input
            type="number"
            min={0}
            max={240}
            value={hours.lastSeatingMinutesBeforeClose}
            disabled={saving}
            onChange={(event) => {
              const value = Number(event.target.value);
              updateConfig((draft) => {
                const nextHours = ensurePackHours(draft);
                nextHours.lastSeatingMinutesBeforeClose = Number.isFinite(value) ? value : 0;
                draft.hours = nextHours;
              });
            }}
          />
        </FormField>
        <OnboardingFieldError
          id="err-onboarding-hours"
          message={errorFor("hours.blocks")}
        />
      </SectionCard>

      <SectionCard title={t("onboarding.schedule.reservationPolicy")}>
        <FormField
          label={t("onboarding.schedule.reservationPolicy")}
          error={errorFor("policies.reservations")}
          required={config.business.verticalId === "restaurant"}
        >
          <Select
            value={reservations ?? ""}
            disabled={saving}
            onChange={(event) => {
              const value = event.target.value as
                | "recommended"
                | "required"
                | "walk_in_only"
                | "";
              updateConfig((draft) => {
                draft.policies = {
                  ...(draft.policies ?? {}),
                  ...(value ? { reservations: value } : { reservations: undefined }),
                };
              });
            }}
          >
            <option value="">{t("onboarding.schedule.reservationPolicyPlaceholder")}</option>
            {RESERVATION_POLICY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </Select>
        </FormField>
      </SectionCard>

      <SectionCard title={t("onboarding.schedule.optionalPoliciesTitle")}>
        <p className="text-sm text-muted-foreground">
          {t("onboarding.schedule.optionalPoliciesNote")}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {POLICY_FIELDS.map((field) => (
            <FormField
              key={field.key}
              label={t(field.labelKey)}
              error={errorFor(`policies.${field.key}`)}
            >
              <Textarea
                value={config.policies?.[field.key] ?? ""}
                disabled={saving}
                onChange={(event) => {
                  const value = event.target.value;
                  updateConfig((draft) => {
                    draft.policies = {
                      ...(draft.policies ?? {}),
                      [field.key]: value,
                    };
                  });
                }}
              />
            </FormField>
          ))}
        </div>
        <OnboardingFieldError
          id="err-onboarding-policies"
          message={errorFor("policies")}
        />
      </SectionCard>
    </div>
  );
}

function KnowledgeStep({
  config,
  knowledge,
  faq,
  setFaq,
  creatingFaq,
  createFaq,
  t,
}: {
  config: TenantConfig;
  knowledge: KnowledgeItem[];
  faq: {
    locale: ConfigLocale;
    category: string;
    question: string;
    answer: string;
  };
  setFaq: React.Dispatch<
    React.SetStateAction<{
      locale: ConfigLocale;
      category: string;
      question: string;
      answer: string;
    }>
  >;
  creatingFaq: boolean;
  createFaq: (event: React.FormEvent) => Promise<void>;
  t: Translator;
}) {
  const published = knowledge.filter((item) => item.status === "published").length;
  const drafts = knowledge.filter((item) => item.status === "draft").length;
  const pairMap = new Map<string, { es: boolean; en: boolean }>();
  for (const item of knowledge) {
    if (item.status === "archived") continue;
    const key = item.pairId ?? item.id;
    const entry = pairMap.get(key) ?? { es: false, en: false };
    if (item.locale === "en") entry.en = true;
    else entry.es = true;
    pairMap.set(key, entry);
  }
  const pairEntries = Array.from(pairMap.values());
  const missingTranslations = pairEntries.filter(
    (pair) => !pair.es || !pair.en,
  ).length;
  const allPairsPublished =
    pairEntries.length > 0 &&
    knowledge
      .filter((item) => item.status !== "archived")
      .every((item) => item.status === "published");
  const enabledBlocks = config.hours?.blocks.filter((block) => block.enabled).length ?? 0;
  const policy = config.policies?.reservations;

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {t("onboarding.knowledge.publishedCount", {
          published,
          draft: drafts,
        })}
      </p>

      {drafts > 0 && published === 0 ? (
        <OnboardingNotice tone="warning">
          <p>
            {t("onboarding.knowledge.draftWarning")}
            <Link
              href="/knowledge"
              className="font-medium text-primary underline underline-offset-2"
            >
              {t("knowledge.title")}
            </Link>
            .
          </p>
        </OnboardingNotice>
      ) : null}

      {knowledge.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground">
          {t("onboarding.knowledge.empty")}
        </p>
      ) : (
        <ul
          aria-label={t("onboarding.knowledge.listAria")}
          className="grid max-h-72 gap-2 overflow-y-auto"
        >
          {knowledge.map((item) => (
            <li
              key={item.id}
              className="grid min-w-0 gap-1 rounded-xl border border-border bg-card p-3 text-sm shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {item.category}
                </span>
                <span className="text-xs text-muted-foreground">
                  {item.locale.toUpperCase()}
                </span>
                <Badge
                  variant={item.status === "published" ? "success" : "warning"}
                  className="ml-auto"
                >
                  {item.status === "published"
                    ? t("knowledge.status.published")
                    : item.status === "archived"
                      ? t("knowledge.status.archived")
                      : t("knowledge.status.draft")}
                </Badge>
              </div>
              <p className="break-words font-medium text-card-foreground">
                {item.question}
              </p>
              <p className="break-words text-muted-foreground">{item.answer}</p>
            </li>
          ))}
        </ul>
      )}

      <SectionCard title={t("knowledge.title")}>
        <form
          className="grid gap-4"
          onSubmit={(event) => void createFaq(event)}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t("knowledge.form.category")} required>
              <Input
                value={faq.category}
                placeholder={t("onboarding.faq.categoryPlaceholder")}
                disabled={creatingFaq}
                onChange={(event) =>
                  setFaq({ ...faq, category: event.target.value })
                }
              />
            </FormField>
            <FormField label={t("knowledge.form.language")}>
              <Select
                value={faq.locale}
                disabled={creatingFaq}
                onChange={(event) =>
                  setFaq({
                    ...faq,
                    locale: event.target.value as ConfigLocale,
                  })
                }
              >
                <option value="es">{t("config.locale.es")}</option>
                <option value="en">{t("config.locale.en")}</option>
              </Select>
            </FormField>
          </div>
          <FormField label={t("onboarding.faq.question")} required>
            <Input
              value={faq.question}
              placeholder={t("onboarding.faq.questionPlaceholder")}
              disabled={creatingFaq}
              onChange={(event) =>
                setFaq({ ...faq, question: event.target.value })
              }
            />
          </FormField>
          <FormField label={t("knowledge.form.answer")} required>
            <Textarea
              value={faq.answer}
              placeholder={t("onboarding.faq.answerPlaceholder")}
              disabled={creatingFaq}
              onChange={(event) =>
                setFaq({ ...faq, answer: event.target.value })
              }
            />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={creatingFaq}>
              {creatingFaq
                ? t("onboarding.faq.adding")
                : t("onboarding.faq.add")}
            </Button>
            <Link
              href="/knowledge"
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("onboarding.faq.manage")}
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard title={t("onboarding.knowledge.pairedTitle")}>
        <p className="meta flush">
          {t("onboarding.knowledge.pairsSummary", {
            pairs: pairMap.size,
            missing: missingTranslations,
          })}
        </p>
        {missingTranslations > 0 ? (
          <Badge variant="warning">{t("knowledge.pair.missingTranslation")}</Badge>
        ) : pairMap.size > 0 ? (
          <Badge variant={allPairsPublished ? "success" : "warning"}>
            {allPairsPublished ? t("knowledge.status.published") : t("knowledge.status.draft")}
          </Badge>
        ) : null}
        <p className="meta flush">
          {t("onboarding.knowledge.policiesSummary", {
            blocks: enabledBlocks,
            policy: policy
              ? t(`onboarding.schedule.policy.${policy}` as MessageKey)
              : t("knowledge.pair.missing"),
          })}
        </p>
      </SectionCard>
    </div>
  );
}

function BehaviorStep({
  config,
  updateConfig,
  errorFor,
  saving,
  t,
}: {
  config: TenantConfig;
  updateConfig: (mutator: (draft: TenantConfig) => void) => void;
  errorFor: (path: string) => string | undefined;
  saving: boolean;
  t: Translator;
}) {
  return (
    <div className="grid gap-4">
      <HelpTip
        label={t("onboarding.help.behavior.label")}
        title={t("onboarding.help.behavior.title")}
        moreHref="/help#assistant"
      >
        {t("onboarding.help.behavior.body")}
      </HelpTip>
      <SectionCard title={t("settings.section.replies")}>
        <div className="grid gap-2">
          <label
            htmlFor="onboarding-assistant-enabled"
            className="flex cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              id="onboarding-assistant-enabled"
              checked={config.assistant.enabled}
              disabled={saving}
              onCheckedChange={(value) => {
                const checked = toggleChecked(value);
                updateConfig((draft) => {
                  draft.assistant.enabled = checked;
                });
              }}
            />
            <span>{t("settings.assistant.enabled")}</span>
          </label>
          <label
            htmlFor="onboarding-assistant-auto-reply"
            className="flex cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              id="onboarding-assistant-auto-reply"
              checked={config.assistant.autoReplyEnabled}
              disabled={saving}
              onCheckedChange={(value) => {
                const checked = toggleChecked(value);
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
            <Select
              value={config.assistant.tone}
              disabled={saving}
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
            </Select>
          </FormField>
          <FormField
            label={t("settings.assistant.fallback")}
            error={errorFor("assistant.fallback")}
          >
            <Select
              value={config.assistant.fallback}
              disabled={saving}
              onChange={(event) => {
                const value = event.target.value as AssistantFallback;
                updateConfig((draft) => {
                  setAssistantFallback(draft, value);
                });
              }}
            >
              {FALLBACK_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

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
            disabled={saving}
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
      </SectionCard>

      <SectionCard title={t("settings.leadFieldsLegend")}>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {LEAD_FIELD_OPTIONS.map((option) => {
            const inputId = `onboarding-lead-field-${option.key}`;
            return (
              <label
                key={option.key}
                htmlFor={inputId}
                className="flex cursor-pointer items-center gap-2 text-sm"
              >
                <Checkbox
                  id={inputId}
                  checked={config.lead.requiredFields.includes(option.key)}
                  disabled={saving}
                  onCheckedChange={(value) =>
                    updateConfig((draft) => {
                      const toggled = toggleLeadField(
                        draft,
                        option.key,
                        toggleChecked(value),
                      );
                      draft.lead = toggled.lead;
                    })
                  }
                />
                <span>{t(option.labelKey)}</span>
              </label>
            );
          })}
        </div>
        <OnboardingFieldError
          id="err-onboarding-lead-fields"
          message={errorFor("lead.requiredFields")}
        />
      </SectionCard>

      <SectionCard title={t("settings.section.capabilities")}>
        <div className="grid gap-2">
          {SUPPORTED_MODULE_OPTIONS.map((option) => {
            const inputId = `onboarding-module-${option.key}`;
            return (
              <label
                key={option.key}
                htmlFor={inputId}
                className="flex cursor-pointer items-center gap-2 text-sm"
              >
                <Checkbox
                  id={inputId}
                  checked={config.modules[option.key]}
                  disabled={saving}
                  onCheckedChange={(value) => {
                    const checked = toggleChecked(value);
                    updateConfig((draft) => {
                      setModuleEnabled(draft, option.key, checked);
                    });
                  }}
                />
                <span>{t(option.labelKey)}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          {t("onboarding.behavior.verticalModulesNote")}
        </p>
        <OnboardingFieldError
          id="err-onboarding-modules"
          message={
            errorFor("modules.humanHandoff") ??
            errorFor("modules.faq") ??
            errorFor("modules.leadCapture")
          }
        />
      </SectionCard>

      <SectionCard title={t("settings.section.handoff")}>
        <div className="grid gap-2">
          <label
            htmlFor="onboarding-handoff-enabled"
            className="flex cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              id="onboarding-handoff-enabled"
              checked={config.handoff.enabled}
              disabled={saving}
              onCheckedChange={(value) => {
                const checked = toggleChecked(value);
                updateConfig((draft) => {
                  setHandoffEnabled(draft, checked);
                });
              }}
            />
            <span>{t("settings.handoff.enabled")}</span>
          </label>
          <label
            htmlFor="onboarding-handoff-hours"
            className="flex cursor-pointer items-center gap-2 text-sm"
          >
            <Checkbox
              id="onboarding-handoff-hours"
              checked={config.handoff.businessHoursOnly}
              disabled={saving}
              onCheckedChange={(value) => {
                const checked = toggleChecked(value);
                updateConfig((draft) => {
                  draft.handoff.businessHoursOnly = checked;
                });
              }}
            />
            <span>{t("settings.handoff.businessHoursOnly")}</span>
          </label>
        </div>
        {config.handoff.enabled && !config.handoff.notifyWebhookUrl ? (
          <OnboardingNotice tone="warning">
            <p>{t("onboarding.behavior.handoffWebhookNeeded")}</p>
          </OnboardingNotice>
        ) : null}
        <OnboardingFieldError
          id="err-onboarding-handoff"
          message={errorFor("handoff.notifyWebhookUrl")}
        />
        <p className="text-xs text-muted-foreground">
          {t("onboarding.behavior.handoffWebhookNote")}{" "}
          <Link
            href="/settings#integraciones"
            className="font-medium text-primary underline underline-offset-2"
          >
            {t("preview.goToSettings")}
          </Link>
        </p>
      </SectionCard>

      <LockedSafetyRules />
    </div>
  );
}

export function OnboardingWizard({
  rootSurface = false,
}: {
  rootSurface?: boolean;
}) {
  const { locale, t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refresh: refreshShellUser } = useAppShell();
  const { refresh: refreshShellHealth } = useShellHealth();
  const { verifySessionBeforeWrite } = useSessionGuard();
  const { confirmDiscard } = useUnsavedChanges();
  const requestedStep = onboardingStepIdFromNumber(searchParams.get("step"));

  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [baseConfig, setBaseConfig] = useState<TenantConfig | null>(null);
  const [baseKey, setBaseKey] = useState("");
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [healthData, setHealthData] = useState<DashboardHealth | null>(null);
  const [healthFetching, setHealthFetching] = useState(false);
  const [healthError, setHealthError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [defaultStepId, setDefaultStepId] = useState<OnboardingStepId | null>(
    null,
  );
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [creatingFaq, setCreatingFaq] = useState(false);
  const [faq, setFaq] = useState({
    locale: "es" as ConfigLocale,
    category: "",
    question: "",
    answer: "",
  });
  const [tryLocal, setTryLocal] = useState(false);
  const [publishedNow, setPublishedNow] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const fallbackName = user?.tenantName?.trim() || t("common.businessFallback");
  const fallbackNameRef = useRef(fallbackName);
  const tryKey = tryStorageKey(user?.tenantId, user?.id);
  const tryKeyRef = useRef<string | null>(tryKey);

  useEffect(() => {
    fallbackNameRef.current = fallbackName;
    tryKeyRef.current = tryKey;
  }, [fallbackName, tryKey]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<SettingsResponse>("settings"),
      api<{ items: KnowledgeItem[] }>("knowledge"),
      api<DashboardHealth>("dashboard/health").catch(() => null),
      api<{ complete?: boolean }>("onboarding/status").catch(() => null),
    ])
      .then(([settingsData, knowledgeData, healthResponse, statusResponse]) => {
        if (!active) return;
        const source = settingsData.draft ?? settingsData.published ?? {};
        const nextConfig = normalizeLoadedConfig(
          source,
          fallbackNameRef.current,
        );
        setSettings(settingsData);
        setConfig(nextConfig);
        setBaseConfig(nextConfig);
        setBaseKey(configKey(nextConfig));
        setKnowledge(knowledgeData.items);
        setHealthData(healthResponse);
        setHealthError(healthResponse === null);
        setOnboardingComplete(statusResponse?.complete === true);
        setLoadError(null);
        const nextStep = deriveOnboardingSteps(
          {
            config: nextConfig,
            settings: settingsData,
            knowledge: knowledgeData.items,
            health: healthResponse,
            tryDone: readTryDone(tryKeyRef.current),
          },
          tRef.current,
        ).nextStepId;
        setDefaultStepId(nextStep ?? "review");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const fallback = tRef.current("onboarding.loadError");
        setLoadError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (issues.length > 0) errorSummaryRef.current?.focus();
  }, [issues]);

  const tryDone = tryLocal || readTryDone(tryKey);
  const progress = useMemo(
    () =>
      config && settings
        ? deriveOnboardingSteps(
            {
              config,
              settings,
              knowledge,
              health: healthData,
              tryDone,
            },
            t,
          )
        : null,
    [config, settings, knowledge, healthData, tryDone, t],
  );
  const stepId: OnboardingStepId =
    requestedStep ?? defaultStepId ?? "business";
  const activeStep = progress?.steps.find((step) => step.id === stepId);
  const currentKey = config ? configKey(config) : "";
  const dirty = Boolean(config && baseConfig && currentKey !== baseKey);

  const discardLocal = useCallback(() => {
    if (baseConfig) setConfig(baseConfig);
    setIssues([]);
    setError(null);
    setNotice(null);
  }, [baseConfig]);

  const issuesByPath = useMemo(() => {
    const map = new Map<string, string>();
    for (const issue of issues) {
      if (!map.has(issue.path)) map.set(issue.path, issue.message);
    }
    return map;
  }, [issues]);
  const errorFor = (path: string): string | undefined => issuesByPath.get(path);

  function updateConfig(mutator: (draft: TenantConfig) => void) {
    if (!config) return;
    const next = structuredClone(config);
    mutator(next);
    setConfig(next);
    setNotice(null);
    setIssues([]);
    setError(null);
  }

  async function saveDraft(): Promise<boolean> {
    if (!config || saving) return false;
    const payload = buildPayload(config);
    const found = validateClient(payload, t, "draft");
    if (found.length > 0) {
      setIssues(found);
      setNotice(null);
      setError(null);
      return false;
    }
    setSaving(true);
    setIssues([]);
    setNotice(null);
    setError(null);
    try {
      if (!(await verifySessionBeforeWrite())) return false;
      const result = await api<{ version?: number }>("settings/draft", {
        method: "PUT",
        body: { config: payload },
      });
      let nextSettings: SettingsResponse;
      try {
        nextSettings = await api<SettingsResponse>("settings");
      } catch {
        nextSettings = {
          published: settings?.published ?? null,
          publishedVersion: settings?.publishedVersion ?? null,
          draft: payload,
          draftVersion:
            result.version ??
            settings?.draftVersion ??
            (settings?.publishedVersion ?? 0) + 1,
        };
      }
      setSettings(nextSettings);
      const nextConfig = normalizeLoadedConfig(
        nextSettings.draft ?? nextSettings.published ?? payload,
        fallbackNameRef.current,
      );
      setConfig(nextConfig);
      setBaseConfig(nextConfig);
      setBaseKey(configKey(nextConfig));
      setNotice(t("onboarding.notice.draftSaved"));
      return true;
    } catch (cause) {
      const foundIssues = issuesFromBody(cause);
      if (foundIssues.length > 0) setIssues(foundIssues);
      else setError(messageFromBody(cause, t("settings.error.saveDraft")));
      return false;
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChangesGuard(dirty, discardLocal, () => saveDraft());

  async function refreshOnboardingHealth(): Promise<void> {
    setHealthFetching(true);
    setHealthError(false);
    refreshShellHealth();
    try {
      const data = await api<DashboardHealth>("dashboard/health");
      setHealthData(data);
    } catch {
      setHealthData(null);
      setHealthError(true);
    } finally {
      setHealthFetching(false);
    }
  }

  async function goToStep(next: OnboardingStepId): Promise<void> {
    if (saving || publishing || creatingFaq) return;
    const needsDraft = Boolean(
      settings && settings.draft === null && settings.published === null,
    );
    if (CONFIG_STEP_IDS.has(stepId) && (dirty || needsDraft)) {
      const saved = await saveDraft();
      if (!saved) return;
    }
    setIssues([]);
    setError(null);
    const basePath = rootSurface && !onboardingComplete ? "/" : "/onboarding";
    router.replace(`${basePath}?step=${onboardingStepNumber(next)}`, {
      scroll: false,
    });
  }

  function previousStep(): void {
    const number = onboardingStepNumber(stepId);
    const previous = ONBOARDING_STEPS.find((step) => step.number === number - 1);
    if (previous) void goToStep(previous.id);
  }

  function nextStep(): void {
    const number = onboardingStepNumber(stepId);
    const next = ONBOARDING_STEPS.find((step) => step.number === number + 1);
    if (next) void goToStep(next.id);
  }

  async function saveAndExit(): Promise<void> {
    if (saving || publishing || completing || creatingFaq) return;
    if (dirty) {
      const saved = await saveDraft();
      if (!saved) return;
    }
    if (rootSurface) {
      router.replace("/");
      return;
    }
    router.push("/");
  }

  async function createFaq(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (creatingFaq) return;
    const payload = {
      locale: faq.locale,
      category: faq.category.trim(),
      question: faq.question.trim(),
      answer: faq.answer.trim(),
    };
    if (!payload.category || !payload.question || !payload.answer) {
      setIssues([{ path: "faq", message: t("onboarding.faq.required") }]);
      return;
    }
    setCreatingFaq(true);
    setIssues([]);
    setError(null);
    setNotice(null);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      const created = await api<{ id?: string }>("knowledge", {
        method: "POST",
        body: payload,
      });
      try {
        const refreshed = await api<{ items: KnowledgeItem[] }>("knowledge");
        setKnowledge(refreshed.items);
      } catch {
        setKnowledge((previous) => [
          ...previous,
          {
            id: created.id ?? `onboarding-${Date.now()}`,
            locale: payload.locale,
            category: payload.category,
            question: payload.question,
            answer: payload.answer,
            status: "published",
            updatedAt: new Date().toISOString(),
          },
        ]);
      }
      setFaq({ locale: faq.locale, category: "", question: "", answer: "" });
      setNotice(t("onboarding.faq.created"));
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, t("onboarding.faq.createError")));
    } finally {
      setCreatingFaq(false);
    }
  }

  async function completeOnboarding(): Promise<void> {
    if (completing) return;
    setCompleting(true);
    setIssues([]);
    setError(null);
    setNotice(null);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      await api<{ ok?: boolean; complete?: boolean }>("onboarding/complete", {
        method: "POST",
      });
      setOnboardingComplete(true);
      setNotice(t("onboarding.notice.completed"));
    } catch (cause) {
      const foundIssues = issuesFromBody(cause);
      if (foundIssues.length > 0) setIssues(foundIssues);
      else setError(messageFromBody(cause, t("onboarding.error.complete")));
    } finally {
      setCompleting(false);
    }
  }

  async function performLogout(): Promise<void> {
    clearAllKnowledgeDrafts();
    setLoggingOut(true);
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      clearAllKnowledgeDrafts();
      hardNavigate("/login");
    }
  }

  function logout(): void {
    confirmDiscard(() => {
      void performLogout();
    });
  }

  async function publishConfig(): Promise<void> {
    if (!config || publishing || completing) return;
    const payload = buildPayload(config);
    const found = validateClient(payload, t, "publish");
    if (found.length > 0) {
      setIssues(found);
      setNotice(null);
      setError(null);
      return;
    }
    setPublishing(true);
    setIssues([]);
    setError(null);
    setNotice(null);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      const result = await api<{ version?: number }>("settings/publish", {
        method: "POST",
        body: { config: payload },
      });
      let nextSettings: SettingsResponse;
      try {
        nextSettings = await api<SettingsResponse>("settings");
      } catch {
        nextSettings = {
          published: payload,
          publishedVersion:
            result.version ?? (settings?.publishedVersion ?? 0) + 1,
          draft: null,
          draftVersion: null,
        };
      }
      setSettings(nextSettings);
      const nextConfig = normalizeLoadedConfig(
        nextSettings.draft ?? nextSettings.published ?? payload,
        fallbackNameRef.current,
      );
      setConfig(nextConfig);
      setBaseConfig(nextConfig);
      setBaseKey(configKey(nextConfig));
      try {
        await api<{ ok?: boolean; complete?: boolean }>("onboarding/complete", {
          method: "POST",
        });
        setOnboardingComplete(true);
      } catch (completeCause) {
        const completeIssues = issuesFromBody(completeCause);
        if (completeIssues.length > 0) setIssues(completeIssues);
        else
          setError(
            messageFromBody(completeCause, t("onboarding.error.complete")),
          );
      }
      setNotice(t("onboarding.notice.published"));
      setPublishedNow(true);
      const refreshed = await refreshShellUser();
      if (!refreshed) {
        setNotice(t("onboarding.notice.publishedPending"));
      }
      void refreshOnboardingHealth();
    } catch (cause) {
      const foundIssues = issuesFromBody(cause);
      if (foundIssues.length > 0) setIssues(foundIssues);
      else setError(messageFromBody(cause, t("settings.error.publish")));
    } finally {
      setPublishing(false);
    }
  }

  function markTrySuccess(): void {
    setTryLocal(true);
    const key = tryKeyRef.current ?? tryStorageKey(user?.tenantId, user?.id);
    if (key && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(key, "1");
      } catch {
        // sessionStorage can fail in private mode; local state still completes the step.
      }
    }
  }

  if (loading) {
    return (
      <main className="grid min-h-svh place-items-center bg-background p-4 text-foreground">
        <OnboardingLoading label={t("onboarding.loading")} />
      </main>
    );
  }

  if (loadError || !config || !settings || !progress) {
    return (
      <main className="mx-auto grid min-h-svh max-w-lg place-items-center bg-background p-4 text-foreground">
        <OnboardingErrorState
          message={loadError ?? t("onboarding.loadError")}
          onRetry={() => {
            setLoading(true);
            setLoadError(null);
            setReloadKey((value) => value + 1);
          }}
        />
      </main>
    );
  }

  const pendingSteps = progress.steps.filter(
    (step) =>
      step.id !== "review" &&
      (step.status === "pending" || step.status === "attention"),
  );
  const hasPublished = settings.published !== null;
  const hasDraft = settings.draft !== null;
  const handoffMissingWebhook = isHandoffWebhookMissing(config);
  const canPublish = hasDraft && !handoffMissingWebhook;
  const stepNumber = onboardingStepNumber(stepId);
  const allComplete = progress.completed === progress.total;
  const tenantName = user?.tenantName?.trim() || t("common.businessFallback");
  const nextPendingStep = progress.nextStepId;
  const busy = saving || publishing || completing || creatingFaq;
  const saveStatusText = publishing
    ? t("settings.actions.publishing")
    : completing
      ? t("onboarding.complete.completing")
      : saving || creatingFaq
        ? t("onboarding.actions.saving")
            : dirty
          ? t("onboarding.header.dirty")
          : hasDraft || hasPublished
            ? t("onboarding.header.saved")
            : t("onboarding.header.unsaved");
  const completionState = progress.completionState;
  const rawPublishedAssistant = settings.published?.assistant;
  const publishedAssistant = rawPublishedAssistant as
    | Record<string, unknown>
    | undefined;
  const publishedAssistantLive =
    !publishedAssistant ||
    (publishedAssistant.enabled !== false &&
      publishedAssistant.autoReplyEnabled !== false);
  const readyDisabled =
    completionState === "ready_not_connected" &&
    healthData?.whatsapp.active === true &&
    !publishedAssistantLive;

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border bg-card/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-base font-semibold leading-none">
              <span aria-hidden="true" className="text-brand-terracotta">
                ✦
              </span>{" "}
              Wasistant
            </span>
            <span
              aria-hidden="true"
              className="hidden text-sm text-muted-foreground sm:inline"
            >
              ·
            </span>
            <span className="min-w-0 truncate text-sm text-muted-foreground">
              {tenantName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              role="status"
              aria-live="polite"
              className="text-xs text-muted-foreground"
            >
              {saveStatusText}
            </span>
            {rootSurface ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={logout}
                disabled={loggingOut}
              >
                {loggingOut
                  ? t("header.menu.loggingOut")
                  : t("header.menu.logout")}
              </Button>
            ) : (
              <Link
                href="/"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t("onboarding.backToSummary")}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6">
        <div className="grid gap-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold leading-tight">
                {t("onboarding.title")}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("onboarding.subtitle")}
              </p>
            </div>
            <p className="text-sm font-medium text-muted-foreground">
              {t("onboarding.stepLabel", { number: stepNumber })}
            </p>
          </div>
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={7}
            aria-valuenow={stepNumber}
            aria-label={t("onboarding.progressAria")}
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${Math.round((stepNumber / 7) * 100)}%` }}
            />
          </div>
        </div>

        {allComplete ? (
          <OnboardingNotice tone="success">
            <p>{t("onboarding.allComplete")}</p>
          </OnboardingNotice>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
          <nav aria-label={t("onboarding.stepsNavAria")} className="min-w-0">
            <ol className="grid gap-2">
              {progress.steps.map((step) => {
                const active = step.id === stepId;
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => void goToStep(step.id)}
                      disabled={busy}
                      aria-current={active ? "step" : undefined}
                      className={`flex w-full min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60 ${
                        active
                          ? "border-primary/50 bg-accent text-accent-foreground shadow-sm"
                          : "border-border bg-card text-card-foreground hover:bg-secondary"
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground"
                        }`}
                      >
                        {step.number}
                      </span>
                      <span className="grid min-w-0 flex-1 gap-1">
                        <span className="truncate text-sm font-medium">
                          {step.title}
                        </span>
                        <span className="flex flex-wrap items-center gap-1">
                          <StatusBadge status={step.status} t={t} />
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <Card className="min-w-0">
            <CardHeader className="gap-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold leading-tight">
                    {activeStep?.title}
                  </h2>
                  {activeStep ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {activeStep.detail}
                    </p>
                  ) : null}
                </div>
                {activeStep ? (
                  <StatusBadge status={activeStep.status} t={t} />
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="grid gap-4">
              <OnboardingErrorSummary
                ref={errorSummaryRef}
                issues={issues}
                title={t("onboarding.issues.title")}
                ariaLabel={t("onboarding.issues.aria")}
                formatIssue={(issue) => issueLabel(issue, t)}
              />
              {error ? (
                <OnboardingNotice tone="error">
                  <p>{error}</p>
                </OnboardingNotice>
              ) : null}
              {notice ? (
                <OnboardingNotice tone="success">
                  <p>{notice}</p>
                </OnboardingNotice>
              ) : null}

              {stepId === "business" ? (
                <BusinessStep
                  config={config}
                  updateConfig={updateConfig}
                  errorFor={errorFor}
                  saving={saving}
                  t={t}
                />
              ) : null}

              {stepId === "schedule" ? (
                <ScheduleStep
                  config={config}
                  locale={locale}
                  updateConfig={updateConfig}
                  errorFor={errorFor}
                  saving={saving}
                  t={t}
                />
              ) : null}

              {stepId === "menu" ? (() => {
                const pack = getVerticalPack(config.business.verticalId);
                return (
                  <SectionCard title={t("onboarding.menu.optionalTitle")}>
                    <p className="text-sm text-muted-foreground">
                      {t("onboarding.menu.optionalBody")}
                    </p>
                    <Link
                      href="/catalog"
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                        className: "w-fit",
                      })}
                    >
                      {t("onboarding.menu.manage", {
                        catalog: pack.vocabulary.catalog[locale].toLowerCase(),
                      })}
                    </Link>
                  </SectionCard>
                );
              })() : null}

              {stepId === "knowledge" ? (
                <KnowledgeStep
                  config={config}
                  knowledge={knowledge}
                  faq={faq}
                  setFaq={setFaq}
                  creatingFaq={creatingFaq}
                  createFaq={createFaq}
                  t={t}
                />
              ) : null}

              {stepId === "behavior" ? (
                <BehaviorStep
                  config={config}
                  updateConfig={updateConfig}
                  errorFor={errorFor}
                  saving={saving}
                  t={t}
                />
              ) : null}

              {stepId === "try" ? (
                <div className="grid gap-4">
                  {tryDone ? null : (
                    <p className="text-sm text-muted-foreground">
                      {t("onboarding.try.hint")}
                    </p>
                  )}
                  <PreviewTab
                    embedded
                    variant="acme"
                    onPreviewSuccess={markTrySuccess}
                  />
                </div>
              ) : null}

              {stepId === "review" ? (
                <div className="grid gap-4">
                  <Alert
                    variant={
                      completionState === "live"
                        ? "success"
                        : completionState === "ready_not_connected"
                          ? "warning"
                          : "info"
                    }
                  >
                    <AlertTitle>
                      {completionState === "live"
                        ? t("onboarding.completion.liveTitle")
                        : completionState === "ready_not_connected"
                          ? readyDisabled
                            ? t("onboarding.completion.readyDisabledTitle")
                            : t("onboarding.completion.readyTitle")
                          : hasDraft
                            ? t("onboarding.completion.incompleteTitle")
                            : t("onboarding.completion.unsavedTitle")}
                    </AlertTitle>
                    <AlertDescription className="text-foreground">
                      {completionState === "live"
                        ? t("onboarding.completion.liveBody")
                        : completionState === "ready_not_connected"
                          ? readyDisabled
                            ? t("onboarding.completion.readyDisabledBody")
                            : t("onboarding.completion.readyBody")
                          : hasDraft
                            ? t("onboarding.completion.incompleteBody")
                            : t("onboarding.completion.unsavedBody")}
                    </AlertDescription>
                  </Alert>

                  <section className="grid gap-3">
                    <h3 className="text-sm font-semibold">
                      {t("onboarding.review.summaryTitle")}
                    </h3>
                    <dl className="grid gap-2 rounded-xl border border-border bg-background/60 p-4 text-sm">
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.review.business")}
                        </dt>
                        <dd className="break-words">{config.business.name}</dd>
                      </div>
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.review.timezone")}
                        </dt>
                        <dd className="break-words">
                          {config.business.timezone}
                        </dd>
                      </div>
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.review.languages")}
                        </dt>
                        <dd className="break-words">
                          {config.business.languages
                            .map((locale) => t(LOCALE_LABEL_KEYS[locale]))
                            .join(" · ")}
                        </dd>
                      </div>
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.review.tone")}
                        </dt>
                        <dd className="break-words">
                          {t(
                            TONE_OPTIONS.find(
                              (option) =>
                                option.value === config.assistant.tone,
                            )?.labelKey ?? "config.tone.friendly",
                          )}
                        </dd>
                      </div>
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.review.fallback")}
                        </dt>
                        <dd className="break-words">
                          {t(
                            FALLBACK_OPTIONS.find(
                              (option) =>
                                option.value === config.assistant.fallback,
                            )?.labelKey ?? "config.fallback.politeDecline",
                          )}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="grid gap-3">
                    <h3 className="text-sm font-semibold">
                      {t("onboarding.review.connectionTitle")}
                    </h3>
                    {healthFetching ? (
                      <OnboardingLoading
                        label={t("onboarding.connect.checking")}
                      />
                    ) : healthError || !healthData ? (
                      <OnboardingErrorState
                        message={t("onboarding.connect.checkError")}
                        onRetry={() => void refreshOnboardingHealth()}
                      />
                    ) : healthData.whatsapp.active ? (
                      <OnboardingNotice tone="success">
                        <p>{t("onboarding.connect.active")}</p>
                      </OnboardingNotice>
                    ) : (
                      <OnboardingNotice tone="warning">
                        <p>
                          {healthData.whatsapp.configured
                            ? t("onboarding.connect.inactive")
                            : t("onboarding.connect.missing")}
                        </p>
                        <p>{t("onboarding.connect.help")}</p>
                      </OnboardingNotice>
                    )}
                    {!(healthError || !healthData) ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => void refreshOnboardingHealth()}
                          disabled={healthFetching}
                        >
                          {healthFetching
                            ? t("common.refreshing")
                            : t("common.retry")}
                        </Button>
                      </div>
                    ) : null}
                  </section>

                  <section className="grid gap-3">
                    <h3 className="text-sm font-semibold">
                      {t("onboarding.review.publishTitle")}
                    </h3>
                    <dl className="grid gap-2 rounded-xl border border-border bg-background/60 p-4 text-sm">
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.publish.publishedConfig")}
                        </dt>
                        <dd>
                          {hasPublished
                            ? t("onboarding.publish.version", {
                                version: settings.publishedVersion ?? "—",
                              })
                            : t("onboarding.publish.unpublished")}
                        </dd>
                      </div>
                      <div className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-baseline">
                        <dt className="text-muted-foreground">
                          {t("onboarding.publish.draftSaved")}
                        </dt>
                        <dd>
                          {hasDraft
                            ? t("onboarding.publish.draftVersion", {
                                version: settings.draftVersion ?? "—",
                              })
                            : t("onboarding.publish.noPending")}
                        </dd>
                      </div>
                    </dl>

                    {pendingSteps.length > 0 ? (
                      <OnboardingNotice tone="warning">
                        <p>{t("onboarding.publish.pendingSteps")}</p>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                          {pendingSteps.map((step) => (
                            <li key={step.id}>
                              {step.title}: {step.detail}
                            </li>
                          ))}
                        </ul>
                      </OnboardingNotice>
                    ) : null}

                    {handoffMissingWebhook ? (
                      <OnboardingNotice tone="warning">
                        <p>{t("onboarding.behavior.handoffWebhookNeeded")}</p>
                        <Link
                          href="/settings#integraciones"
                          className="font-medium text-primary underline underline-offset-2"
                        >
                          {t("preview.goToSettings")}
                        </Link>
                      </OnboardingNotice>
                    ) : null}

                    {!canPublish && !handoffMissingWebhook ? (
                      <p className="text-sm text-muted-foreground">
                        {hasPublished
                          ? t("onboarding.publish.noChanges")
                          : t("onboarding.publish.saveDraftFirst")}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      {!onboardingComplete && !canPublish && hasPublished && !handoffMissingWebhook ? (
                        <Button
                          type="button"
                          onClick={() => void completeOnboarding()}
                          disabled={completing}
                        >
                          {completing
                            ? t("onboarding.complete.completing")
                            : t("onboarding.complete.button")}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          onClick={() => void publishConfig()}
                          disabled={!canPublish || publishing || completing}
                        >
                          {publishing
                            ? t("settings.actions.publishing")
                            : t("onboarding.publish.publishButton")}
                        </Button>
                      )}
                      {publishedNow ||
                      completionState === "live" ||
                      onboardingComplete ? (
                        <>
                          {/* Full document navigation re-evaluates the
                              onboarding gate after publishing/completing. */}
                          <a
                            href="/inbox"
                            className={buttonVariants({ variant: "secondary" })}
                          >
                            {t("onboarding.publish.goToInbox")}
                          </a>
                          <a
                            href="/assistant?preview=1"
                            className={buttonVariants({ variant: "secondary" })}
                          >
                            {t("onboarding.publish.testAssistant")}
                          </a>
                        </>
                      ) : null}
                      {completionState === "saved_incomplete" &&
                      nextPendingStep &&
                      nextPendingStep !== stepId ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void goToStep(nextPendingStep)}
                        >
                          {t("onboarding.completion.resume")}
                        </Button>
                      ) : null}
                    </div>
                  </section>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={previousStep}
                  disabled={stepNumber <= 1 || busy}
                >
                  {t("onboarding.actions.back")}
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void saveAndExit()}
                    disabled={busy}
                  >
                    {saving
                      ? t("onboarding.actions.saving")
                      : t("onboarding.actions.saveAndExit")}
                  </Button>
                  {stepNumber < 7 ? (
                    <Button
                      type="button"
                      onClick={nextStep}
                      disabled={busy}
                    >
                      {saving
                        ? t("onboarding.actions.saving")
                        : t("onboarding.actions.next")}
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
