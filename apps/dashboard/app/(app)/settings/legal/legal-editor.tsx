"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LegalBody } from "@/components/legal-body";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  analyzeLegalContent,
  LEGAL_DOC_LABEL_KEYS,
  LEGAL_DOC_SLUGS,
  LEGAL_LOCALES,
  LEGAL_SETTING_FIELDS,
  renderLegalTokens,
} from "@/lib/legal-format";
import type {
  LegalAnalysis,
  LegalContent,
  LegalDocSlug,
  LegalDocuments,
  LegalLocale,
  LegalSettingKey,
  LegalSettings,
  LegalStatus,
} from "@/lib/legal-format";
import type { ApiIssue } from "@/lib/types";

interface PlatformLegalResponse {
  platformRole: "admin" | "legal";
  content: LegalContent | null;
  status: LegalStatus;
  approvalMode: string | null;
  approvedAt: string | null;
  analysis: LegalAnalysis;
}

interface SaveLegalResponse {
  ok: true;
  content: LegalContent;
  status: "draft";
  analysis: LegalAnalysis;
  updatedAt: string;
}

interface ApproveLegalResponse {
  ok: true;
  status: "approved";
  approvalMode: string;
  approvedAt: string;
}

const EMPTY_SETTINGS: LegalSettings = {};

function normalizeDocuments(documents: LegalDocuments | undefined): LegalDocuments {
  const next: LegalDocuments = {};
  for (const slug of LEGAL_DOC_SLUGS) {
    const doc = documents?.[slug];
    if (!doc) continue;
    next[slug] = {
      ...(doc.es !== undefined && doc.es !== null ? { es: doc.es } : {}),
      ...(doc.en !== undefined && doc.en !== null ? { en: doc.en } : {}),
    };
  }
  return next;
}

function uniqueKeys(items: Array<{ key: string }>): string[] {
  return [...new Set(items.map((item) => item.key))];
}

function snapshotOf(settings: LegalSettings, documents: LegalDocuments): string {
  const orderedSettings = Object.fromEntries(
    Object.entries(settings).sort(([left], [right]) => left.localeCompare(right)),
  );
  const orderedDocuments = LEGAL_DOC_SLUGS.map((item) => ({
    slug: item,
    es: documents[item]?.es ?? null,
    en: documents[item]?.en ?? null,
  }));
  return JSON.stringify({ settings: orderedSettings, documents: orderedDocuments });
}

export function LegalEditor({ seedContent }: { seedContent: LegalContent }) {
  const { t } = useI18n();
  const { verifySessionBeforeWrite } = useSessionGuard();
  const initialSettings: LegalSettings = { ...EMPTY_SETTINGS, ...seedContent.settings };
  const initialDocuments = normalizeDocuments(seedContent.documents);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [platformRole, setPlatformRole] = useState<"admin" | "legal" | null>(null);
  const [status, setStatus] = useState<LegalStatus>("draft");
  const [approvalMode, setApprovalMode] = useState<string | null>(null);
  const [settings, setSettings] = useState<LegalSettings>(initialSettings);
  const [documents, setDocuments] = useState<LegalDocuments>(initialDocuments);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshotOf(initialSettings, initialDocuments),
  );
  const [hasSavedContent, setHasSavedContent] = useState(false);
  const [slug, setSlug] = useState<LegalDocSlug>("privacy-policy");
  const [locale, setLocale] = useState<LegalLocale>("es");
  const [pending, setPending] = useState<"save" | "approve" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    api<PlatformLegalResponse>("platform/legal")
      .then((data) => {
        if (cancelled) return;
        setPlatformRole(data.platformRole);
        setStatus(data.status);
        setApprovalMode(data.approvalMode);
        if (data.content) {
          const nextSettings = { ...EMPTY_SETTINGS, ...data.content.settings };
          const nextDocuments = normalizeDocuments(data.content.documents);
          setSettings(nextSettings);
          setDocuments(nextDocuments);
          setSavedSnapshot(snapshotOf(nextSettings, nextDocuments));
          setHasSavedContent(true);
        }
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        const statusCode =
          typeof cause === "object" && cause !== null && "status" in cause
            ? (cause as { status?: number }).status
            : undefined;
        if (statusCode === 403) {
          setForbidden(true);
        } else {
          setError(messageFromBody(cause, tRef.current("legal.editor.loadError")));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeBody = documents[slug]?.[locale] ?? "";
  const analysis = useMemo(
    () => analyzeLegalContent({ settings, documents }),
    [settings, documents],
  );
  const unresolvedKeys = useMemo(() => uniqueKeys(analysis.unresolved), [analysis]);
  const unknownKeys = useMemo(() => uniqueKeys(analysis.unknown), [analysis]);
  const dirty = snapshotOf(settings, documents) !== savedSnapshot;
  const canApprove = platformRole !== null && hasSavedContent && !dirty && pending === null;

  function updateSetting(key: LegalSettingKey, value: string) {
    if (pending !== null) return;
    setSettings((prev) => ({ ...prev, [key]: value }));
    setNotice(null);
  }

  function updateBody(value: string) {
    if (pending !== null) return;
    setDocuments((prev) => ({
      ...prev,
      [slug]: { ...(prev[slug] ?? {}), [locale]: value },
    }));
    setNotice(null);
  }

  function insertPlaceholder(key: LegalSettingKey) {
    if (!platformRole || pending !== null) return;
    const token = `{{legal.${key}}}`;
    const element = bodyRef.current;
    const start = element?.selectionStart ?? activeBody.length;
    const end = element?.selectionEnd ?? activeBody.length;
    const next = `${activeBody.slice(0, start)}${token}${activeBody.slice(end)}`;
    updateBody(next);
    requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const caret = start + token.length;
      element.setSelectionRange(caret, caret);
    });
  }

  async function save() {
    setPending("save");
    setNotice(null);
    setError(null);
    setIssues([]);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      const response = await api<SaveLegalResponse>("platform/legal", {
        method: "PUT",
        body: { settings, documents },
      });
      const nextSettings = { ...EMPTY_SETTINGS, ...response.content.settings };
      const nextDocuments = normalizeDocuments(response.content.documents);
      setSettings(nextSettings);
      setDocuments(nextDocuments);
      setSavedSnapshot(snapshotOf(nextSettings, nextDocuments));
      setHasSavedContent(true);
      setStatus("draft");
      setApprovalMode(null);
      setNotice(t("legal.editor.saveSuccess"));
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, t("legal.editor.saveError")));
    } finally {
      setPending(null);
    }
  }

  async function approve() {
    if (!canApprove) return;
    const label =
      platformRole === "admin"
        ? t("legal.editor.approveConfirmAdmin")
        : t("legal.editor.approveConfirmLegal");
    if (!window.confirm(label)) return;

    setPending("approve");
    setNotice(null);
    setError(null);
    setIssues([]);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      const response = await api<ApproveLegalResponse>("platform/legal/approve", {
        method: "POST",
        body: {},
      });
      setStatus("approved");
      setApprovalMode(response.approvalMode);
      setNotice(
        response.approvalMode === "self_approved"
          ? t("legal.editor.approvedSelf")
          : t("legal.editor.approvedLegal"),
      );
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, t("legal.editor.approveError")));
    } finally {
      setPending(null);
    }
  }

  if (loading) return <p className="loading">{t("legal.editor.loading")}</p>;

  if (forbidden) {
    return (
      <div className="stack">
        <h1 className="page-title">{t("legal.editor.title")}</h1>
        <div className="error-box" role="alert">
          {t("legal.editor.forbidden")}
        </div>
      </div>
    );
  }

  if (error && !platformRole) {
    return (
      <div className="stack">
        <h1 className="page-title">{t("legal.editor.title")}</h1>
        <div className="error-box" role="alert">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="page-title">{t("legal.editor.title")}</h1>
        <span className={`status ${status === "approved" ? "dot" : "dot-espera"}`}>
          {status === "approved"
            ? approvalMode === "self_approved"
              ? t("legal.editor.status.approvedSelf")
              : t("legal.editor.status.approvedLegal")
            : t("legal.editor.status.draft")}
        </span>
      </div>

      <p className="notice flush">
        <strong>{t("legal.editor.controlTitle")}</strong> {t("legal.editor.controlText")}
      </p>

      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}

      {issues.length > 0 ? (
        <div className="error-box" role="alert">
          <ul>
            {issues.map((issue) => (
              <li key={`${issue.path}:${issue.message}`}>
                {issue.path}: {issue.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {notice ? <p className="notice flush">{notice}</p> : null}

      {dirty ? (
        <p className="notice flush">{t("legal.editor.unsaved")}</p>
      ) : !hasSavedContent ? (
        <p className="notice flush">{t("legal.editor.uninitialized")}</p>
      ) : null}

      {unknownKeys.length > 0 ? (
        <div className="error-box" role="alert">
          {t("legal.editor.unknownPlaceholders", {
            keys: unknownKeys.map((key) => `legal.${key}`).join(", "),
          })}
        </div>
      ) : null}

      {unresolvedKeys.length > 0 ? (
        <p className="notice flush">
          {t("legal.editor.unresolvedPlaceholders", {
            keys: unresolvedKeys.join(", "),
          })}
        </p>
      ) : null}

      <section className="stack">
        <h2 className="section-title">{t("legal.editor.dataTitle")}</h2>
        {LEGAL_SETTING_FIELDS.map((field) => (
          <div className="field" key={field.key}>
            <label className="label" htmlFor={`legal-${field.key}`}>
              {t(field.labelKey)}
            </label>
            {field.type === "textarea" ? (
              <textarea
                id={`legal-${field.key}`}
                className="textarea"
                value={settings[field.key] ?? ""}
                disabled={pending !== null}
                onChange={(event) => updateSetting(field.key, event.target.value)}
              />
            ) : (
              <input
                id={`legal-${field.key}`}
                className="input"
                type={field.type === "date" ? "date" : "text"}
                value={settings[field.key] ?? ""}
                disabled={pending !== null}
                onChange={(event) => updateSetting(field.key, event.target.value)}
              />
            )}
          </div>
        ))}
      </section>

      <hr className="hairline flush" />

      <section className="stack">
        <h2 className="section-title">{t("legal.editor.docsTitle")}</h2>

        <div className="row">
          {LEGAL_DOC_SLUGS.map((item) => (
            <button
              key={item}
              type="button"
              className={item === slug ? "btn btn-primary" : "btn btn-secondary"}
              disabled={pending !== null}
              onClick={() => {
                setSlug(item);
                setNotice(null);
              }}
            >
              {t(LEGAL_DOC_LABEL_KEYS[item])}
            </button>
          ))}
        </div>

        <div className="row row-tight">
          {LEGAL_LOCALES.map((item) => (
            <button
              key={item}
              type="button"
              className={item === locale ? "btn btn-primary" : "btn btn-secondary"}
              disabled={pending !== null}
              onClick={() => setLocale(item)}
            >
              {item === "es" ? t("legal.editor.localeEs") : t("legal.editor.localeEn")}
            </button>
          ))}
        </div>

        <div className="field">
          <label className="label" htmlFor="legal-markdown">
            {t("legal.editor.markdownLabel", { doc: t(LEGAL_DOC_LABEL_KEYS[slug]), locale: locale.toUpperCase() })}
          </label>
          <textarea
            id="legal-markdown"
            ref={bodyRef}
            className="textarea config-textarea"
            value={activeBody}
            spellCheck={false}
            disabled={pending !== null}
            onChange={(event) => updateBody(event.target.value)}
          />
          {activeBody.trim().length === 0 ? (
            <p className="muted">{t("legal.editor.emptyBody")}</p>
          ) : null}
        </div>

        <div className="stack">
          <span className="label">{t("legal.editor.insertPlaceholder")}</span>
          <div className="row row-tight">
            {LEGAL_SETTING_FIELDS.map((field) => (
              <button
                key={field.key}
                type="button"
                className="btn btn-secondary"
                disabled={pending !== null}
                onClick={() => insertPlaceholder(field.key)}
              >
                {`{{legal.${field.key}}}`}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <h3 className="section-title">{t("legal.editor.preview")}</h3>
          <div className="preview legal-doc">
            <h2 className="section-title">{locale === "es" ? t("legal.spanishSection") : t("legal.englishSection")}</h2>
            <LegalBody body={renderLegalTokens(activeBody, settings, locale)} />
          </div>
        </div>

        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending !== null}
            onClick={() => save()}
          >
            {pending === "save" ? t("legal.editor.saving") : t("legal.editor.save")}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!canApprove}
            title={
              dirty
                ? t("legal.editor.saveBeforeApprove")
                : !hasSavedContent
                  ? t("legal.editor.saveFirst")
                  : undefined
            }
            onClick={() => approve()}
          >
            {pending === "approve" ? t("legal.editor.approving") : t("legal.editor.approve")}
          </button>
        </div>
      </section>
    </div>
  );
}
