"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { EmptyState, ErrorState, FormErrorSummary, InlineNotice, LoadingState } from "@/components/ui";
import { useUnsavedChangesGuard } from "@/components/unsaved-changes-provider";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  CONFIG_LOCALES,
  LEAD_FIELDS,
  buildPayload,
  configKey,
  configToJson,
  issueLabel,
  normalizeLoadedConfig,
  parseJsonConfig,
  validateClient,
  type AssistantFallback,
  type AssistantTone,
  type ConfigLocale,
  type LeadField,
  type TenantConfig,
} from "@/lib/config-model";
import type { ApiIssue, SettingsResponse } from "@/lib/types";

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

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="error-text">
      {message}
    </p>
  );
}

export function SettingsEditor() {
  const { user, refresh: refreshShellUser } = useAppShell();
  const { verifySessionBeforeWrite } = useSessionGuard();
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [baseConfig, setBaseConfig] = useState<TenantConfig | null>(null);
  const [baseKey, setBaseKey] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<"draft" | "publish" | null>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const fallbackName = user?.tenantName?.trim() || "Mi negocio";
  const fallbackNameRef = useRef(fallbackName);
  useEffect(() => {
    fallbackNameRef.current = fallbackName;
  }, [fallbackName]);

  const applyLoadedSettings = useCallback(
    (data: SettingsResponse, options?: { preserveFeedback?: boolean }) => {
      const source = data.draft ?? data.published ?? {};
      const next = normalizeLoadedConfig(source, fallbackNameRef.current);
      setSettings(data);
      setConfig(next);
      setBaseConfig(next);
      setBaseKey(configKey(next));
      setJsonText(configToJson(next));
      setJsonError(null);
      if (!options?.preserveFeedback) {
        setIssues([]);
        setNotice(null);
        setError(null);
      }
    },
    [],
  );

  function retrySettings() {
    setLoading(true);
    setError(null);
    api<SettingsResponse>("settings")
      .then((data) => applyLoadedSettings(data))
      .catch((cause: unknown) =>
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? "No se pudo cargar la configuración."
            : messageFromBody(cause, "No se pudo cargar la configuración."),
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    let active = true;
    api<SettingsResponse>("settings")
      .then((data) => {
        if (!active) return;
        applyLoadedSettings(data);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? "No se pudo cargar la configuración."
            : messageFromBody(cause, "No se pudo cargar la configuración."),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyLoadedSettings]);

  useEffect(() => {
    if (issues.length > 0) errorSummaryRef.current?.focus();
  }, [issues]);

  const issuesByPath = useMemo(() => {
    const map = new Map<string, string>();
    for (const issue of issues) {
      if (!map.has(issue.path)) map.set(issue.path, issue.message);
    }
    return map;
  }, [issues]);

  const errorFor = (path: string): string | undefined => issuesByPath.get(path);
  const currentKey = config ? configKey(config) : "";
  const dirty = Boolean(config && (jsonError !== null || currentKey !== baseKey));
  const disabled = pending !== null || jsonError !== null;

  const discardLocalChanges = useCallback(() => {
    if (baseConfig) {
      setConfig(baseConfig);
      setJsonText(configToJson(baseConfig));
      setJsonError(null);
    }
    setIssues([]);
    setNotice(null);
    setError(null);
  }, [baseConfig]);

  function updateConfig(mutator: (draft: TenantConfig) => void) {
    if (!config) return;
    const next = structuredClone(config);
    mutator(next);
    setConfig(next);
    if (jsonError === null) setJsonText(configToJson(next));
    setNotice(null);
    setIssues([]);
    setError(null);
  }

  async function save(publish: boolean): Promise<boolean> {
    if (!config || pending !== null) return false;
    if (jsonError !== null) {
      setNotice(null);
      return false;
    }
    const payload = buildPayload(config);
    const foundIssues = validateClient(payload, publish ? "publish" : "draft");
    if (foundIssues.length > 0) {
      setIssues(foundIssues);
      setNotice(null);
      setError(null);
      return false;
    }

    setPending(publish ? "publish" : "draft");
    setIssues([]);
    setNotice(null);
    setError(null);
    try {
      if (!(await verifySessionBeforeWrite())) return false;
      const result = publish
        ? await api<{ version?: number }>("settings/publish", {
            method: "POST",
            body: { config: payload },
          })
        : await api<{ version?: number }>("settings/draft", {
            method: "PUT",
            body: { config: payload },
          });

      let nextSettings: SettingsResponse;
      try {
        nextSettings = await api<SettingsResponse>("settings");
      } catch {
        const current = settings;
        nextSettings = publish
          ? {
              published: payload,
              publishedVersion:
                result.version ?? (current?.publishedVersion ?? 0) + 1,
              draft: null,
              draftVersion: null,
            }
          : {
              published: current?.published ?? null,
              publishedVersion: current?.publishedVersion ?? null,
              draft: payload,
              draftVersion: result.version ?? current?.draftVersion ?? 1,
            };
      }
      applyLoadedSettings(nextSettings, { preserveFeedback: true });
      if (publish) {
        const refreshed = await refreshShellUser();
        setNotice(
          refreshed
            ? "Configuración publicada"
            : "Configuración publicada. No se pudo actualizar la zona horaria mostrada; recarga la página para ver las horas actualizadas.",
        );
      } else {
        setNotice("Borrador guardado");
      }
      return true;
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) {
        setIssues(found);
      } else {
        const fallback = publish
          ? "No se pudo publicar la configuración."
          : "No se pudo guardar el borrador.";
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      }
      return false;
    } finally {
      setPending(null);
    }
  }

  useUnsavedChangesGuard(
    dirty,
    discardLocalChanges,
    () => save(false),
  );

  if (error && !config) {
    return (
      <div className="stack">
        <ErrorState message={error} onRetry={retrySettings} />
      </div>
    );
  }

  if (!config) {
    return loading ? (
      <LoadingState label="Cargando configuración…" variant="block" />
    ) : (
      <EmptyState description="Sin configuración." />
    );
  }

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

  function changeJson(value: string) {
    setJsonText(value);
    setNotice(null);
    setIssues([]);
    setError(null);
    const parsed = parseJsonConfig(value, fallbackNameRef.current);
    if (!parsed.ok) {
      setJsonError(parsed.message);
      return;
    }
    setJsonError(null);
    setConfig(parsed.config);
  }

  const showLegalLink = user?.platformRole === "admin" || user?.platformRole === "legal";

  return (
    <div className="stack">
      <div className="row-between">
        <div className="config-heading">
          <p className="muted flush">
            Ajusta cómo responde tu asistente. Guarda un borrador o publica los cambios.
          </p>
          <p className="config-status flush" aria-live="polite">
            {settings?.publishedVersion ? (
              <span className="badge badge-published">
                Publicada v{settings.publishedVersion}
              </span>
            ) : (
              <span className="badge">Sin publicar</span>
            )}
            {settings?.draftVersion ? (
              <span className="badge badge-draft">Borrador v{settings.draftVersion} sin publicar</span>
            ) : null}
            {dirty ? <span className="badge badge-draft">Cambios sin guardar</span> : null}
          </p>
        </div>
        {showLegalLink ? (
          <Link className="btn btn-secondary" href="/settings/legal">
            Contenido legal
          </Link>
        ) : null}
      </div>

      {error ? <ErrorState message={error} /> : null}

      {jsonError ? (
        <ErrorState message="Tienes un error en el JSON avanzado. Corrige el texto o usa “Descartar cambios JSON” para volver al formulario." />
      ) : null}

      <FormErrorSummary
        ref={errorSummaryRef}
        issues={issues}
        title="Revisa la configuración antes de continuar:"
        ariaLabel="Revisa la configuración"
        formatIssue={issueLabel}
      />

      <fieldset className="config-fieldset">
        <legend className="config-legend">Tu negocio</legend>

        <div className="field">
          <label className="label" htmlFor="config-business-name">
            Nombre del negocio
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
          <label className="label" htmlFor="config-business-timezone">
            Zona horaria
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
            Por ejemplo America/Hermosillo. La zona publicada controla las fechas y horas del
            panel; guardar un borrador no cambia las horas mostradas.
          </p>
          <FieldError id="err-business-timezone" message={errorFor("business.timezone")} />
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
                    disabled={disabled || lastOne}
                    onChange={(event) => toggleLanguage(locale, event.target.checked)}
                  />
                  {LOCALE_LABELS[locale]}
                </label>
              );
            })}
          </div>
          <FieldError id="err-business-languages" message={errorFor("business.languages")} />
        </fieldset>

        <div className="field">
          <label className="label" htmlFor="config-default-language">
            Idioma por defecto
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
                {LOCALE_LABELS[locale]}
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
            Días de retención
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
            Días que se conservan mensajes y eventos antes de la limpieza (7 a 3650).
          </p>
          <FieldError id="err-retention-days" message={errorFor("retentionDays")} />
        </div>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">Cómo responde</legend>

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
            El asistente responde mensajes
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
            Respuestas automáticas activadas
          </label>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="config-assistant-tone">
              Tono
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
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="label" htmlFor="config-assistant-fallback">
              Si no sabe responder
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
                  {option.label}
                </option>
              ))}
            </select>
            <FieldError id="err-assistant-fallback" message={errorFor("assistant.fallback")} />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="config-max-reply-length">
            Largo máximo de respuesta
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
        <legend className="config-legend">Qué puede hacer</legend>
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
              {option.label}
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
          <legend className="label">Datos del cliente que queremos pedir</legend>
          <div className="checkbox-list">
            {LEAD_FIELD_OPTIONS.map((option) => (
              <label className="checkbox-item" key={option.key}>
                <input
                  type="checkbox"
                  checked={config.lead.requiredFields.includes(option.key)}
                  disabled={disabled}
                  onChange={(event) => toggleLeadField(option.key, event.target.checked)}
                />
                {option.label}
              </label>
            ))}
          </div>
          <FieldError id="err-lead-required-fields" message={errorFor("lead.requiredFields")} />
        </fieldset>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">Traspaso a una persona</legend>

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
            Activar traspaso a una persona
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
            Solo en horario laboral
          </label>
        </div>

        <div className="field">
          <label className="label" htmlFor="config-handoff-webhook">
            URL del webhook de traspaso
          </label>
          <input
            id="config-handoff-webhook"
            className="input"
            type="url"
            value={config.handoff.notifyWebhookUrl ?? ""}
            disabled={disabled}
            placeholder="https://ejemplo.com/webhook"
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
            Se requiere al publicar si el traspaso está activo; también debes activar
            “Ofrecer traspaso a una persona” en Qué puede hacer.
          </p>
          <FieldError id="err-handoff-webhook" message={errorFor("handoff.notifyWebhookUrl")} />
        </div>
      </fieldset>

      <fieldset className="config-fieldset">
        <legend className="config-legend">Avisos y webhooks</legend>

        <div className="field">
          <label className="label" htmlFor="config-lead-webhook">
            URL de webhook para nuevos clientes (opcional)
          </label>
          <input
            id="config-lead-webhook"
            className="input"
            type="url"
            value={config.notifications.leadWebhookUrl ?? ""}
            disabled={disabled}
            placeholder="https://ejemplo.com/leads"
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
            URL de webhook para alertas (opcional)
          </label>
          <input
            id="config-alert-webhook"
            className="input"
            type="url"
            value={config.notifications.alertWebhookUrl ?? ""}
            disabled={disabled}
            placeholder="https://ejemplo.com/alertas"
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

        <fieldset className="config-subfieldset">
          <legend className="label">Avisos por WhatsApp al dueño</legend>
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
              Avisarme por WhatsApp cuando haya handoffs o clientes nuevos
            </label>
          </div>
          <p className="meta flush">
            Si lo activas, al publicar necesitas teléfono, nombre de plantilla e idioma de
            plantilla.
          </p>

          <div className="field">
            <label className="label" htmlFor="config-owner-alert-phone">
              Teléfono del dueño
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
                Nombre de la plantilla de WhatsApp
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
                Idioma de la plantilla
              </label>
              <input
                id="config-owner-alert-language"
                className="input"
                value={config.notifications.ownerAlerts?.templateLanguage ?? ""}
                disabled={disabled}
                placeholder="es o es_MX"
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

      <details className="config-advanced">
        <summary>Opciones avanzadas (JSON)</summary>
        <div className="stack config-advanced-body">
          <p className="meta flush">
            Edita la configuración completa. Si el JSON es válido, el formulario se actualiza;
            si tiene un error, corrige el texto o descarta esos cambios para volver al
            formulario.
          </p>
          <div className="field">
            <label className="label" htmlFor="config-json">
              Configuración avanzada (JSON)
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
                onClick={() => {
                  setJsonText(configToJson(config));
                  setJsonError(null);
                  setIssues([]);
                  setError(null);
                }}
              >
                Descartar cambios JSON
              </button>
            </div>
          ) : null}
        </div>
      </details>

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
          {pending === "draft" ? "Guardando…" : "Guardar borrador"}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled}
          onClick={() => {
            void save(true);
          }}
        >
          {pending === "publish" ? "Publicando…" : "Publicar"}
        </button>
      </div>
    </div>
  );
}
