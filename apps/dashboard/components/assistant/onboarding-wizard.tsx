"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth } from "@/components/app-shell-provider";
import { useUnsavedChangesGuard } from "@/components/unsaved-changes-provider";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, issuesFromBody, messageFromBody } from "@/lib/api";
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

const TONE_OPTIONS: Array<{ value: AssistantTone; label: string }> = [
  { value: "friendly", label: "Amigable" },
  { value: "formal", label: "Formal" },
  { value: "concise", label: "Conciso" },
];

const FALLBACK_OPTIONS: Array<{ value: AssistantFallback; label: string }> = [
  { value: "human_handoff", label: "Pasar a una persona" },
  { value: "polite_decline", label: "Rechazo cortés" },
];

const MODULE_OPTIONS: Array<{
  key: keyof TenantConfig["modules"];
  label: string;
}> = [
  { key: "faq", label: "Preguntas frecuentes" },
  { key: "leadCapture", label: "Capturar clientes cuando pidan cotización" },
  { key: "humanHandoff", label: "Ofrecer traspaso a una persona" },
  { key: "vacationRental", label: "Renta vacacional" },
  { key: "tours", label: "Tours" },
  { key: "restaurant", label: "Restaurante" },
];

const LEAD_FIELD_OPTIONS: Array<{ key: LeadField; label: string }> = [
  { key: "name", label: "Nombre" },
  { key: "service", label: "Servicio" },
  { key: "date", label: "Fecha" },
  { key: "partySize", label: "Personas" },
];

const LOCALE_LABELS: Record<ConfigLocale, string> = { es: "Español", en: "Inglés" };

const STATUS_LABEL: Record<string, string> = {
  complete: "Completo",
  pending: "Pendiente",
  attention: "Atención",
};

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAppShell();
  const { refresh: refreshShellHealth } = useShellHealth();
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

  const fallbackName = user?.tenantName?.trim() || "Mi negocio";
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
          const next = deriveOnboardingSteps({
            config: nextConfig,
            settings: settingsData,
            knowledge: knowledgeData.items,
            health: healthResponse,
            tryDone: readTryDone(tryKeyRef.current),
          }).nextStepId;
          return next ?? "publish";
        });
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setLoadError(messageFromBody(cause, "No se pudo cargar la puesta en marcha."));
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
        ? deriveOnboardingSteps({
            config,
            settings,
            knowledge,
            health: healthData,
            tryDone,
          })
        : null,
    [config, settings, knowledge, healthData, tryDone],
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
    const found = validateClient(payload, "draft");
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
      setNotice("Borrador guardado.");
      return true;
    } catch (cause) {
      const foundIssues = issuesFromBody(cause);
      if (foundIssues.length > 0) setIssues(foundIssues);
      else setError(messageFromBody(cause, "No se pudo guardar el borrador."));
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
        { path: "faq", message: "Completa categoría, pregunta y respuesta." },
      ]);
      return;
    }
    setCreatingFaq(true);
    setIssues([]);
    setError(null);
    setNotice(null);
    try {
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
      setNotice("Pregunta creada y publicada.");
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, "No se pudo crear la pregunta."));
    } finally {
      setCreatingFaq(false);
    }
  }

  async function publishConfig(): Promise<void> {
    if (!config || publishing) return;
    const payload = buildPayload(config);
    const found = validateClient(payload, "publish");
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
      setNotice("Tu asistente está publicado.");
      setPublishedNow(true);
      void refreshOnboardingHealth();
    } catch (cause) {
      const foundIssues = issuesFromBody(cause);
      if (foundIssues.length > 0) setIssues(foundIssues);
      else setError(messageFromBody(cause, "No se pudo publicar la configuración."));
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
    return <p className="loading">Cargando puesta en marcha…</p>;
  }

  if (loadError || !config || !settings || !progress) {
    return (
      <div className="stack">
        <div className="error-box" role="alert">
          <p className="flush">{loadError ?? "No se pudo cargar la puesta en marcha."}</p>
          <button
            type="button"
            className="btn btn-secondary mt-8"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((value) => value + 1);
            }}
          >
            Reintentar
          </button>
        </div>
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
          <h1 className="page-title">Puesta en marcha</h1>
          <p className="muted mt-4 flush">
            Configura tu asistente paso a paso y publícalo cuando esté listo.
          </p>
        </div>
        <Link href="/asistente?tab=resumen" className="btn btn-secondary">
          Volver a Resumen
        </Link>
      </div>

      {allComplete ? (
        <p className="notice flush" role="status">
          Todo listo: tu asistente está configurado y publicado.
        </p>
      ) : null}

      <div className="onboarding-layout">
        <nav aria-label="Pasos de puesta en marcha">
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
                        {STATUS_LABEL[step.status] ?? step.status}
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
          aria-label={`Paso ${stepNumber} de 7: ${
            activeStep?.title ?? ""
          }`}
        >
          <div className="onboarding-step-header">
            <div>
              <p className="meta flush">Paso {stepNumber} de 7</p>
              <h2 className="section-title flush">{activeStep?.title}</h2>
              {activeStep ? <p className="meta flush">{activeStep.detail}</p> : null}
            </div>
            {activeStep ? (
              <span className={`badge onboarding-status-${activeStep.status}`}>
                {STATUS_LABEL[activeStep.status] ?? activeStep.status}
              </span>
            ) : null}
          </div>

          {issues.length > 0 ? (
            <div
              ref={errorSummaryRef}
              tabIndex={-1}
              className="error-box"
              role="alert"
              aria-label="Revisa los pasos"
            >
              <p className="flush">
                <strong>Revisa antes de continuar:</strong>
              </p>
              <ul>
                {issues.map((issue, index) => (
                  <li key={`${issue.path}:${issue.message}:${index}`}>
                    {issueLabel(issue)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {error ? (
            <div className="error-box" role="alert">
              {error}
            </div>
          ) : null}
          {notice ? (
            <p className="notice flush" role="status">
              {notice}
            </p>
          ) : null}

          {stepId === "meet" ? (
            <fieldset className="config-fieldset">
              <legend className="config-legend">Tu negocio</legend>
              <div className="field">
                <label className="label" htmlFor="onboarding-business-name">
                  Nombre del negocio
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
                  Zona horaria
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
                  Por ejemplo America/Hermosillo. El formato de fechas del panel usa por ahora
                  la zona de Hermosillo; el ajuste por zona del negocio está planificado aparte.
                </p>
                <FieldError
                  id="err-onboarding-business-timezone"
                  message={errorFor("business.timezone")}
                />
              </div>
              <fieldset className="config-subfieldset">
                <legend className="label">Idiomas disponibles</legend>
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
                        {LOCALE_LABELS[locale]}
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
                  Idioma por defecto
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
                      {LOCALE_LABELS[locale]}
                    </option>
                  ))}
                </select>
              </div>
            </fieldset>
          ) : null}

          {stepId === "teach" ? (
            <div className="stack">
              <p className="meta flush">
                Publicadas: {knowledge.filter((item) => item.status === "published").length} ·
                Borradores: {knowledge.filter((item) => item.status === "draft").length}
              </p>
              {knowledge.filter((item) => item.status === "draft").length > 0 &&
              knowledge.filter((item) => item.status === "published").length === 0 ? (
                <p className="preview-draft-note">
                  Tienes borradores sin publicar. Puedes publicarlos desde{" "}
                  <Link href="/asistente?tab=conocimiento">Conocimiento</Link>.
                </p>
              ) : null}
              <form className="stack" onSubmit={(event) => void createFaq(event)}>
                <div className="field-row">
                  <div className="field">
                    <label className="label" htmlFor="onboarding-faq-category">
                      Categoría
                    </label>
                    <input
                      id="onboarding-faq-category"
                      className="input"
                      value={faq.category}
                      placeholder="Ej. Check-in"
                      disabled={creatingFaq}
                      onChange={(event) =>
                        setFaq({ ...faq, category: event.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="onboarding-faq-locale">
                      Idioma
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
                      <option value="es">Español</option>
                      <option value="en">Inglés</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-faq-question">
                    Pregunta frecuente
                  </label>
                  <input
                    id="onboarding-faq-question"
                    className="input"
                    value={faq.question}
                    placeholder="¿A qué hora es el check-in?"
                    disabled={creatingFaq}
                    onChange={(event) =>
                      setFaq({ ...faq, question: event.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-faq-answer">
                    Respuesta aprobada
                  </label>
                  <textarea
                    id="onboarding-faq-answer"
                    className="textarea"
                    value={faq.answer}
                    placeholder="El check-in es a partir de las 15:00."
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
                    {creatingFaq ? "Agregando…" : "Agregar pregunta"}
                  </button>
                  <Link
                    href="/asistente?tab=conocimiento"
                    className="btn btn-secondary"
                  >
                    Gestionar conocimiento
                  </Link>
                </div>
              </form>
            </div>
          ) : null}

          {stepId === "communicate" ? (
            <fieldset className="config-fieldset">
              <legend className="config-legend">Cómo responde</legend>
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
                  El asistente responde mensajes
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
                  Respuestas automáticas activadas
                </label>
              </div>
              <div className="field-row">
                <div className="field">
                  <label className="label" htmlFor="onboarding-tone">
                    Tono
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
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-fallback">
                    Si no sabe responder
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
                        {option.label}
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
                  Largo máximo de respuesta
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
                <legend className="config-legend">Qué puede hacer</legend>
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
                      {option.label}
                    </label>
                  ))}
                </div>
                <fieldset className="config-subfieldset">
                  <legend className="label">Datos del cliente que queremos pedir</legend>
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
                        {option.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </fieldset>

              <fieldset className="config-fieldset">
                <legend className="config-legend">Traspaso a una persona</legend>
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
                    Activar traspaso a una persona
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
                    Solo en horario laboral
                  </label>
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-handoff-webhook">
                    URL del webhook de traspaso
                  </label>
                  <input
                    id="onboarding-handoff-webhook"
                    type="url"
                    className="input"
                    value={config.handoff.notifyWebhookUrl ?? ""}
                    disabled={saving}
                    placeholder="https://ejemplo.com/webhook"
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
                <legend className="config-legend">Avisos por WhatsApp al dueño</legend>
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
                    Avisarme por WhatsApp cuando haya handoffs o clientes nuevos
                  </label>
                </div>
                <div className="field">
                  <label className="label" htmlFor="onboarding-owner-phone">
                    Teléfono del dueño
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
                      Nombre de la plantilla de WhatsApp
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
                      Idioma de la plantilla
                    </label>
                    <input
                      id="onboarding-owner-language"
                      className="input"
                      value={config.notifications.ownerAlerts?.templateLanguage ?? ""}
                      disabled={saving}
                      placeholder="es o es_MX"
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
                <p className="loading" role="status">
                  Verificando estado de WhatsApp…
                </p>
              ) : healthError || !healthData ? (
                <div className="error-box" role="alert">
                  <p className="flush">No se pudo verificar el estado del canal de WhatsApp.</p>
                </div>
              ) : healthData.whatsapp.active ? (
                <p className="notice flush" role="status">
                  WhatsApp conectado y activo.
                </p>
              ) : (
                <div className="preview-draft-note">
                  <p className="flush">
                    {healthData.whatsapp.configured
                      ? "El canal de WhatsApp está inactivo."
                      : "Falta configurar un canal de WhatsApp."}
                  </p>
                  <p className="meta flush">
                    La conexión del canal la configura el equipo/soporte de Wasistant; no se
                    puede conectar desde aquí.
                  </p>
                </div>
              )}
              <div className="row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void refreshOnboardingHealth()}
                  disabled={healthFetching}
                >
                  {healthFetching ? "Actualizando…" : "Reintentar"}
                </button>
              </div>
            </div>
          ) : null}

          {stepId === "try" ? (
            <div className="stack">
              {tryDone ? (
                <p className="notice flush" role="status">
                  Ya probaste el asistente en esta sesión.
                </p>
              ) : (
                <p className="meta flush">
                  Envía una pregunta de prueba para completar este paso.
                </p>
              )}
              <PreviewTab embedded onPreviewSuccess={markTrySuccess} />
            </div>
          ) : null}

          {stepId === "publish" ? (
            <div className="stack">
              <dl className="health-facts">
                <div>
                  <dt>Configuración publicada</dt>
                  <dd>
                    {hasPublished
                      ? `Versión ${settings.publishedVersion ?? "—"}`
                      : "Sin publicar todavía"}
                  </dd>
                </div>
                <div>
                  <dt>Borrador guardado</dt>
                  <dd>
                    {hasDraft
                      ? `Versión ${settings.draftVersion ?? "—"} (sin publicar)`
                      : "Sin cambios pendientes"}
                  </dd>
                </div>
              </dl>

              {pendingSteps.length > 0 ? (
                <div className="preview-draft-note">
                  <p className="flush">Pasos pendientes antes de publicar:</p>
                  <ul>
                    {pendingSteps.map((step) => (
                      <li key={step.id}>
                        {step.title}: {step.detail}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {!canPublish ? (
                <p className="meta flush">
                  {hasPublished
                    ? "No hay cambios pendientes por publicar."
                    : "Guarda un borrador en los pasos anteriores para poder publicar."}
                </p>
              ) : null}

              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void publishConfig()}
                  disabled={!canPublish || publishing}
                >
                  {publishing ? "Publicando…" : "Publicar configuración"}
                </button>
                {publishedNow ? (
                  <>
                    <Link href="/" className="btn btn-secondary">
                      Ir a la Bandeja
                    </Link>
                    <Link href="/asistente?tab=probar" className="btn btn-secondary">
                      Probar asistente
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
              Atrás
            </button>
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void saveAndExit()}
                disabled={saving || publishing || creatingFaq}
              >
                {saving ? "Guardando…" : "Guardar y salir"}
              </button>
              {stepNumber < 7 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={nextStep}
                  disabled={saving || publishing || creatingFaq}
                >
                  {saving ? "Guardando…" : "Siguiente"}
                </button>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
