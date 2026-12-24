"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LegalBody } from "@/components/legal-body";
import { useSessionGuard } from "@/components/session-guard-provider";
import { api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  analyzeLegalContent,
  LEGAL_DOC_LABELS,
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
  const { verifySessionBeforeWrite } = useSessionGuard();
  const initialSettings: LegalSettings = { ...EMPTY_SETTINGS, ...seedContent.settings };
  const initialDocuments = normalizeDocuments(seedContent.documents);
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
          setError(messageFromBody(cause, "No se pudo cargar la configuración legal."));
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
      setNotice(
        "Guardado. El contenido vigente quedó en DRAFT hasta que se apruebe (no hay paso de publicación).",
      );
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, "No se pudo guardar el contenido legal."));
    } finally {
      setPending(null);
    }
  }

  async function approve() {
    if (!canApprove) return;
    const label =
      platformRole === "admin"
        ? "Confirmo que revisé el contenido legal y los placeholders están completos (autorrevisión de admin)."
        : "Confirmo que revisé el contenido legal y los placeholders están completos.";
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
          ? "Aprobado por admin (autorrevisión). El banner DRAFT desaparece de las páginas públicas."
          : "Aprobado por revisor legal. El banner DRAFT desaparece de las páginas públicas.",
      );
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, "No se pudo aprobar el contenido legal."));
    } finally {
      setPending(null);
    }
  }

  if (loading) return <p className="loading">Cargando…</p>;

  if (forbidden) {
    return (
      <div className="stack">
        <h1 className="page-title">Contenido legal</h1>
        <div className="error-box" role="alert">
          Tu cuenta no tiene permiso para editar el contenido legal.
        </div>
      </div>
    );
  }

  if (error && !platformRole) {
    return (
      <div className="stack">
        <h1 className="page-title">Contenido legal</h1>
        <div className="error-box" role="alert">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="page-title">Contenido legal</h1>
        <span className={`status ${status === "approved" ? "dot" : "dot-espera"}`}>
          {status === "approved"
            ? approvalMode === "self_approved"
              ? "Aprobado (autorrevisión admin)"
              : "Aprobado (revisor legal)"
            : "DRAFT"}
        </span>
      </div>

      <p className="notice flush">
        <strong>Control legal:</strong> Guardar actualiza el contenido vigente y regresa el aviso a
        DRAFT. No hay paso de publicación; el banner DRAFT desaparece solo al pulsar Aprobar. Los
        documentos con un solo idioma se muestran solo en ese idioma.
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
        <p className="notice flush">
          Tienes cambios sin guardar. Guarda antes de aprobar el contenido legal.
        </p>
      ) : !hasSavedContent ? (
        <p className="notice flush">
          El contenido inicial aún no está guardado en la base de datos. Guárdalo para poder
          aprobarlo.
        </p>
      ) : null}

      {unknownKeys.length > 0 ? (
        <div className="error-box" role="alert">
          Placeholders desconocidos: {unknownKeys.map((key) => `legal.${key}`).join(", ")}. Al
          guardar serán rechazados.
        </div>
      ) : null}

      {unresolvedKeys.length > 0 ? (
        <p className="notice flush">
          Placeholders sin dato (se muestran como <code>[Pendiente]</code> y bloquean la aprobación):{" "}
          {unresolvedKeys.join(", ")}.
        </p>
      ) : null}

      <section className="stack">
        <h2 className="section-title">Datos legales</h2>
        {LEGAL_SETTING_FIELDS.map((field) => (
          <div className="field" key={field.key}>
            <label className="label" htmlFor={`legal-${field.key}`}>
              {field.label}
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
        <h2 className="section-title">Documentos legales</h2>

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
              {LEGAL_DOC_LABELS[item]}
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
              {item === "es" ? "Español (ES)" : "English (EN)"}
            </button>
          ))}
        </div>

        <div className="field">
          <label className="label" htmlFor="legal-markdown">
            Markdown — {LEGAL_DOC_LABELS[slug]} ({locale.toUpperCase()})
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
            <p className="muted">
              Sin contenido en este idioma: la página pública no mostrará esta sección.
            </p>
          ) : null}
        </div>

        <div className="stack">
          <span className="label">Insertar placeholder</span>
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
          <h3 className="section-title">Vista previa</h3>
          <div className="preview legal-doc">
            <h2 className="section-title">{locale === "es" ? "Español" : "English"}</h2>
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
            {pending === "save" ? "Guardando…" : "Guardar"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!canApprove}
            title={
              dirty
                ? "Guarda los cambios antes de aprobar"
                : !hasSavedContent
                  ? "Guarda el contenido primero"
                  : undefined
            }
            onClick={() => approve()}
          >
            {pending === "approve" ? "Aprobando…" : "Aprobar contenido legal"}
          </button>
        </div>
      </section>
    </div>
  );
}
