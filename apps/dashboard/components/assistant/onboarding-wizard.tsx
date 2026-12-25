"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { ErrorState, FormErrorSummary, InlineNotice, LoadingState } from "@/components/ui";
import { useUnsavedChangesGuard } from "@/components/unsaved-changes-provider";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  CONFIG_LOCALES,
  LEAD_FIELDS,
  buildPayload,
  configKey,
  issueLabel,
  normalizeLoadedConfig,
  validateClient,
  type AssistantFallback,
  type AssistantTone,
  type ConfigLocale,
  type LeadField,
  type TenantConfig,
} from "@/lib/config-model";
import {
  ONBOARDING_STEPS,
  deriveOnboardingSteps,
  onboardingStepIdFromNumber,
  onboardingStepNumber,
  type OnboardingStepId,
} from "@/lib/onboarding-progress";
import type { MessageKey, Translator } from "@/lib/i18n";
import type {
  ApiIssue,
  DashboardHealth,
  KnowledgeItem,
  SettingsResponse,
} from "@/lib/types";
import { PreviewTab } from "./preview-tab";

const CONFIG_STEPS: ReadonlySet<OnboardingStepId> = new Set([
  "meet",
  "communicate",
  "capabilities",
]);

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
  key: keyof TenantConfig["modules"];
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

const LOCALE_LABEL_KEYS: Record<ConfigLocale, MessageKey> = {
  es: "config.locale.es",
  en: "config.locale.en",
};

const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  complete: "onboarding.status.complete",
  pending: "onboarding.status.pending",
  attention: "onboarding.status.attention",
};

function statusLabelFor(status: string, t: Translator): string {
  const key = STATUS_LABEL_KEYS[status];
  return key ? t(key) : status;
}

function tryStorageKey(tenantId: string | undefined, userId: string | undefined): string | null {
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

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="error-text">
      {message}
    </p>
  );
}

export function OnboardingWizard() {
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refresh: refreshShellUser } = useAppShell();
  const { refresh: refreshShellHealth } = useShellHealth();
  const { verifySessionBeforeWrite } = useSessionGuard();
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
  const [selectedStepId, setSelectedStepId] = useState<OnboardingStepId | null>(
    requestedStep,
  );
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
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
    ])
      .then(([settingsData, knowledgeData, healthResponse]) => {
        if (!active) return;
        const source = settingsData.draft ?? settingsData.published ?? {};
        const nextConfig = normalizeLoadedConfig(source, fallbackNameRef.current);
        setSettings(settingsData);
        setConfig(nextConfig);
        setBaseConfig(nextConfig);
        setBaseKey(configKey(nextConfig));
        setKnowledge(knowledgeData.items);
        setHealthData(healthResponse);
        setHealthError(healthResponse === null);
        setLoadError(null);
        setSelectedStepId((current) => {
          if (current) return current;
          const next = deriveOnboardingSteps(
            {
              config: nextConfig,
              settings: settingsData,
              knowledge: knowledgeData.items,
              health: healthResponse,
              tryDone: readTryDone(tryKeyRef.current),
            },
            tRef.current,
          ).nextStepId;
          return next ?? "publish";
        });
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
  const stepId: OnboardingStepId = selectedStepId ?? "meet";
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
            result.version ?? settings?.draftVersion ?? (settings?.publishedVersion ?? 0) + 1,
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
    if (CONFIG_STEPS.has(stepId) && (dirty || needsDraft)) {
      const saved = await saveDraft();
      if (!saved) return;
    }
    setSelectedStepId(next);
    setIssues([]);
    setError(null);
    router.replace(`/asistente/onboarding?step=${onboardingStepNumber(next)}`, {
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
    if (saving || publishing || creatingFaq) return;
    if (dirty) {
      const saved = await saveDraft();
      if (!saved) return;
    }
    router.push("/asistente?tab=resumen");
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
      setIssues([
        { path: "faq", message: t("onboarding.faq.required") },
      ]);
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

  async function publishConfig(): Promise<void> {
    if (!config || publishing) return;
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
          publishedVersion: result.version ?? (settings?.publishedVersion ?? 0) + 1,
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
    return <LoadingState label={t("onboarding.loading")} variant="block" />;
  }

  if (loadError || !config || !settings || !progress) {
    return (
      <div className="stack">
        <ErrorState
          message={loadError ?? t("onboarding.loadError")}
          onRetry={() => {
            setLoading(true);
            setLoadError(null);
            setReloadKey((value) => value + 1);
          }}
        />
      </div>
    );
  }

  const pendingSteps = progress.steps.filter(
    (step) => step.id !== "publish" && step.status !== "complete",
  );
  const hasPublished = settings.published !== null;
  const hasDraft = settings.draft !== null;
  const canPublish = hasDraft;
  const stepNumber = onboardingStepNumber(stepId);
  const allComplete = progress.completed === progress.total;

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
    <div className="stack onboarding-page">
      <div className="row-between">
        <div>
          <h1 className="page-title">{t("onboarding.title")}</h1>
          <p className="muted mt-4 flush">{t("onboarding.subtitle")}</p>
        </div>
        <Link href="/asistente?tab=resumen" className="btn btn-secondary">
          {t("onboarding.backToSummary")}
        </Link>
      </div>

      {allComplete ? (
        <InlineNotice tone="success">{t("onboarding.allComplete")}</InlineNotice>
      ) : null}

      <div className="onboarding-layout">
        <nav aria-label={t("onboarding.stepsNavAria")}>
          <ol className="onboarding-steps">
            {progress.steps.map((step) => {
              const active = step.id === stepId;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    className={`onboarding-step-button${active ? " active" : ""}`}
                    aria-current={active ? "step" : undefined}
                    onClick={() => void goToStep(step.id)}
                    disabled={saving || publishing || creatingFaq}
                  >
                    <span className="onboarding-step-number">{step.number}</span>
                    <span className="onboarding-step-main">
                      <span className="onboarding-step-title">{step.title}</span>
                      <span className={`badge onboarding-status-${step.status}`}>
                        {statusLabelFor(step.status, t)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <section
          className="onboarding-panel"
          aria-label={t("onboarding.stepAria", {
            number: stepNumber,
            title: activeStep?.title ?? "",
          })}
        >
          <div className="onboarding-step-header">
            <div>
              <p className="meta flush">{t("onboarding.stepLabel", { number: stepNumber })}</p>
              <h2 className="section-title flush">{activeStep?.title}</h2>
              {activeStep ? <p className="meta flush">{activeStep.detail}</p> : null}
            </div>
            {activeStep ? (
              <span className={`badge onboarding-status-${activeStep.status}`}>
                {statusLabelFor(activeStep.status, t)}
              </span>
            ) : null}
          </div>

          <FormErrorSummary
            ref={errorSummaryRef}
            issues={issues}
            title={t("onboarding.issues.title")}
            ariaLabel={t("onboarding.issues.aria")}
            formatIssue={(issue) => issueLabel(issue, t)}
          />
          {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
          {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

          {stepId === "meet" ? (
            <fieldset className="config-fieldset">
              <legend className="config-legend">{t("settings.section.business")}</legend>
              <div className="field">
                <label className="label" htmlFor="onboarding-business-name">
                  {t("settings.business.name")}
                </label>
                <input
                  id="onboarding-business-name"
                  className="input"
                  value={config.business.name}
                  disabled={saving}
                  aria-invalid={errorFor("business.name") ? true : undefined}
                  aria-describedby={
                    errorFor("business.name") ? "err-onboarding-business-name" : undefined
                  }
                  onChange={(event) => {
                    const value = event.target.value;
                    updateConfig((draft) => {
                      draft.business.name = value;
                    });
                  }}
                />
                <FieldError
                  id="err-onboarding-business-name"
                  message={errorFor("business.name")}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="onboarding-business-timezone">
                  {t("settings.business.timezone")}
                </label>
                <input
                  id="onboarding-business-timezone"
                  className="input"
                  value={config.business.timezone}
                  disabled={saving}
                  placeholder="America/Hermosillo"
                  aria-invalid={errorFor("business.timezone") ? true : undefined}
                  aria-describedby="onboarding-timezone-help"
                  onChange={(event) => {
                    const value = event.target.value;
                    updateConfig((draft) => {
                      draft.business.timezone = value;
                    });
                  }}
                />
                <p id="onboarding-timezone-help" className="meta flush">
                  {t("settings.business.timezoneHelp")}
                </p>
                <FieldError
                  id="err-onboarding-business-timezone"
                  message={errorFor("business.timezone")}
                />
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
                          disabled={saving || lastOne}
                          onChange={(event) => toggleLanguage(locale, event.target.checked)}
                        />
                        {t(LOCALE_LABEL_KEYS[locale])}
                      </label>
                    );
                  })}
                </div>
                <FieldError
                  id="err-onboarding-business-languages"
                  message={errorFor("business.languages")}
                />
              </fieldset>
              <div className="field">
                <label className="label" htmlFor="onboarding-default-language">
                  {t("settings.business.defaultLanguage")}
                </label>
                <select
                  id="onboarding-default-language"
                  className="select"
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
                </select>
              </div>
            </fieldset>
          ) : null}

          {stepId === "teach" ? (
            <div className="stack">
              <p className="meta flush">
                {t("onboarding.teach.publishedCount", {
                  published: knowledge.filter((item) => item.status === "published").length,
                  draft: knowledge.filter((item) => item.status === "draft").length,
                })}
              </p>
              {knowledge.filter((item) => item.status === "draft").length > 0 &&
              knowledge.filter((item) => item.status === "published").length === 0 ? (
                <InlineNotice tone="warning">
                  {t("onboarding.teach.draftWarning")}
                  <Link href="/asistente?tab=conocimiento">
                    {t("assistant.tabs.knowledge")}
                  </Link>
                  .
                </InlineNotice>
              ) : null}
              <form className="stack" onSubmit={(event) => void createFaq(event)}>
                <div className="field-row">
                  <div className="field">
                    <label className="label" htmlFor="onboarding-faq-category">
                      {t("knowledge.form.category")}
                    </label>
                    <input
                      id="onboarding-faq-category"
                      className="input"
                      value={faq.category}
                      placeholder={t("onboarding.faq.categoryPlaceholder")}
                      disabled={creatingFaq}
                      onChange={(event) =>
                        setFaq({ ...faq, category: event.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="onboarding-faq-locale">
                      {t("knowledge.form.language")}
                    </label>
                    <select
                      id="onboarding-faq-locale"
                      className="select"
                      value={faq.locale}
                      disabled={creatingFaq}
                      onChange={(event) =>
                        setFaq({ ...faq, locale: event.target.value as ConfigLocale })
                      }
                    >
                      <option value="es">{t("config.locale.es")}</option>
                      <option value="en">{t("config.locale.en")}</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-faq-question">
                    {t("onboarding.faq.question")}
                  </label>
                  <input
                    id="onboarding-faq-question"
                    className="input"
                    value={faq.question}
                    placeholder={t("onboarding.faq.questionPlaceholder")}
                    disabled={creatingFaq}
                    onChange={(event) =>
                      setFaq({ ...faq, question: event.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-faq-answer">
                    {t("knowledge.form.answer")}
                  </label>
                  <textarea
                    id="onboarding-faq-answer"
                    className="textarea"
                    value={faq.answer}
                    placeholder={t("onboarding.faq.answerPlaceholder")}
                    disabled={creatingFaq}
                    onChange={(event) =>
                      setFaq({ ...faq, answer: event.target.value })
                    }
                  />
                </div>
                <div className="row">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={creatingFaq}
                  >
                    {creatingFaq ? t("onboarding.faq.adding") : t("onboarding.faq.add")}
                  </button>
                  <Link
                    href="/asistente?tab=conocimiento"
                    className="btn btn-secondary"
                  >
                    {t("onboarding.faq.manage")}
                  </Link>
                </div>
              </form>
            </div>
          ) : null}

          {stepId === "communicate" ? (
            <fieldset className="config-fieldset">
              <legend className="config-legend">{t("settings.section.replies")}</legend>
              <div className="checkbox-list">
                <label className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={config.assistant.enabled}
                    disabled={saving}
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
                    disabled={saving}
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
                  <label className="label" htmlFor="onboarding-tone">
                    {t("settings.assistant.tone")}
                  </label>
                  <select
                    id="onboarding-tone"
                    className="select"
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
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-fallback">
                    {t("settings.assistant.fallback")}
                  </label>
                  <select
                    id="onboarding-fallback"
                    className="select"
                    value={config.assistant.fallback}
                    disabled={saving}
                    aria-invalid={errorFor("assistant.fallback") ? true : undefined}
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
                  <FieldError
                    id="err-onboarding-fallback"
                    message={errorFor("assistant.fallback")}
                  />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="onboarding-max-reply-length">
                  {t("settings.assistant.maxReplyLength")}
                </label>
                <input
                  id="onboarding-max-reply-length"
                  type="number"
                  min={100}
                  max={4000}
                  className="input"
                  value={
                    Number.isFinite(config.assistant.maxReplyLength)
                      ? config.assistant.maxReplyLength
                      : ""
                  }
                  disabled={saving}
                  aria-invalid={errorFor("assistant.maxReplyLength") ? true : undefined}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    updateConfig((draft) => {
                      draft.assistant.maxReplyLength = Number.isFinite(value)
                        ? value
                        : Number.NaN;
                    });
                  }}
                />
                <FieldError
                  id="err-onboarding-max-reply-length"
                  message={errorFor("assistant.maxReplyLength")}
                />
              </div>
            </fieldset>
          ) : null}

          {stepId === "capabilities" ? (
            <>
              <fieldset className="config-fieldset">
                <legend className="config-legend">{t("settings.section.capabilities")}</legend>
                <div className="checkbox-list">
                  {MODULE_OPTIONS.map((option) => (
                    <label className="checkbox-item" key={option.key}>
                      <input
                        type="checkbox"
                        checked={config.modules[option.key]}
                        disabled={saving}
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
                <fieldset className="config-subfieldset">
                  <legend className="label">{t("settings.leadFieldsLegend")}</legend>
                  <div className="checkbox-list">
                    {LEAD_FIELD_OPTIONS.map((option) => (
                      <label className="checkbox-item" key={option.key}>
                        <input
                          type="checkbox"
                          checked={config.lead.requiredFields.includes(option.key)}
                          disabled={saving}
                          onChange={(event) =>
                            toggleLeadField(option.key, event.target.checked)
                          }
                        />
                        {t(option.labelKey)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </fieldset>

              <fieldset className="config-fieldset">
                <legend className="config-legend">{t("settings.section.handoff")}</legend>
                <div className="checkbox-list">
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={config.handoff.enabled}
                      disabled={saving}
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
                      disabled={saving}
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
                <div className="field">
                  <label className="label" htmlFor="onboarding-handoff-webhook">
                    {t("settings.handoff.webhook")}
                  </label>
                  <input
                    id="onboarding-handoff-webhook"
                    type="url"
                    className="input"
                    value={config.handoff.notifyWebhookUrl ?? ""}
                    disabled={saving}
                    placeholder={t("settings.handoff.webhookPlaceholder")}
                    aria-invalid={errorFor("handoff.notifyWebhookUrl") ? true : undefined}
                    onChange={(event) => {
                      const value = event.target.value;
                      updateConfig((draft) => {
                        draft.handoff.notifyWebhookUrl = value;
                      });
                    }}
                  />
                  <FieldError
                    id="err-onboarding-handoff-webhook"
                    message={errorFor("handoff.notifyWebhookUrl")}
                  />
                </div>
              </fieldset>

              <fieldset className="config-fieldset">
                <legend className="config-legend">{t("settings.notifications.ownerAlertsLegend")}</legend>
                <div className="checkbox-list">
                  <label className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={config.notifications.ownerAlerts?.enabled ?? false}
                      disabled={saving}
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
                <div className="field">
                  <label className="label" htmlFor="onboarding-owner-phone">
                    {t("settings.notifications.ownerPhone")}
                  </label>
                  <input
                    id="onboarding-owner-phone"
                    className="input"
                    value={config.notifications.ownerAlerts?.phone ?? ""}
                    disabled={saving}
                    placeholder="+521555000000"
                    aria-invalid={errorFor("notifications.ownerAlerts.phone") ? true : undefined}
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
                    id="err-onboarding-owner-phone"
                    message={errorFor("notifications.ownerAlerts.phone")}
                  />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="label" htmlFor="onboarding-owner-template">
                      {t("settings.notifications.templateName")}
                    </label>
                    <input
                      id="onboarding-owner-template"
                      className="input"
                      value={config.notifications.ownerAlerts?.templateName ?? ""}
                      disabled={saving}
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
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="onboarding-owner-language">
                      {t("settings.notifications.templateLanguage")}
                    </label>
                    <input
                      id="onboarding-owner-language"
                      className="input"
                      value={config.notifications.ownerAlerts?.templateLanguage ?? ""}
                      disabled={saving}
                      placeholder={t("settings.notifications.templateLanguagePlaceholder")}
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
                  </div>
                </div>
              </fieldset>
            </>
          ) : null}

          {stepId === "connect" ? (
            <div className="stack">
              {healthFetching ? (
                <LoadingState label={t("onboarding.connect.checking")} />
              ) : healthError || !healthData ? (
                <ErrorState
                  message={t("onboarding.connect.checkError")}
                  onRetry={() => void refreshOnboardingHealth()}
                />
              ) : healthData.whatsapp.active ? (
                <InlineNotice tone="success">{t("onboarding.connect.active")}</InlineNotice>
              ) : (
                <InlineNotice tone="warning">
                  <p className="flush">
                    {healthData.whatsapp.configured
                      ? t("onboarding.connect.inactive")
                      : t("onboarding.connect.missing")}
                  </p>
                  <p className="meta flush">{t("onboarding.connect.help")}</p>
                </InlineNotice>
              )}
              {!(healthError || !healthData) ? (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void refreshOnboardingHealth()}
                    disabled={healthFetching}
                  >
                    {healthFetching ? t("common.refreshing") : t("common.retry")}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {stepId === "try" ? (
            <div className="stack">
              {tryDone ? null : (
                <p className="meta flush">{t("onboarding.try.hint")}</p>
              )}
              <PreviewTab embedded onPreviewSuccess={markTrySuccess} />
            </div>
          ) : null}

          {stepId === "publish" ? (
            <div className="stack">
              <dl className="health-facts">
                <div>
                  <dt>{t("onboarding.publish.publishedConfig")}</dt>
                  <dd>
                    {hasPublished
                      ? t("onboarding.publish.version", {
                          version: settings.publishedVersion ?? "—",
                        })
                      : t("onboarding.publish.unpublished")}
                  </dd>
                </div>
                <div>
                  <dt>{t("onboarding.publish.draftSaved")}</dt>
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
                <InlineNotice tone="warning">
                  <p className="flush">{t("onboarding.publish.pendingSteps")}</p>
                  <ul>
                    {pendingSteps.map((step) => (
                      <li key={step.id}>
                        {step.title}: {step.detail}
                      </li>
                    ))}
                  </ul>
                </InlineNotice>
              ) : null}

              {!canPublish ? (
                <p className="meta flush">
                  {hasPublished
                    ? t("onboarding.publish.noChanges")
                    : t("onboarding.publish.saveDraftFirst")}
                </p>
              ) : null}

              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void publishConfig()}
                  disabled={!canPublish || publishing}
                >
                  {publishing ? t("settings.actions.publishing") : t("onboarding.publish.publishButton")}
                </button>
                {publishedNow ? (
                  <>
                    <Link href="/" className="btn btn-secondary">
                      {t("onboarding.publish.goToInbox")}
                    </Link>
                    <Link href="/asistente?tab=probar" className="btn btn-secondary">
                      {t("onboarding.publish.testAssistant")}
                    </Link>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="onboarding-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={previousStep}
              disabled={stepNumber <= 1 || saving || publishing}
            >
              {t("onboarding.actions.back")}
            </button>
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void saveAndExit()}
                disabled={saving || publishing || creatingFaq}
              >
                {saving ? t("onboarding.actions.saving") : t("onboarding.actions.saveAndExit")}
              </button>
              {stepNumber < 7 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={nextStep}
                  disabled={saving || publishing || creatingFaq}
                >
                  {saving ? t("onboarding.actions.saving") : t("onboarding.actions.next")}
                </button>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
