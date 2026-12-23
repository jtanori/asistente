"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAppShell } from "@/components/app-shell-provider";
import {
  useUnsavedChanges,
  useUnsavedChangesGuard,
} from "@/components/unsaved-changes-provider";
import type { ApiIssue, KnowledgeGap, KnowledgeItem, MeResponse } from "@/lib/types";

interface FormState {
  id: string | null;
  category: string;
  locale: string;
  question: string;
  answer: string;
  updatedAt: string | null;
}

const EMPTY_FORM: FormState = {
  id: null,
  category: "",
  locale: "es",
  question: "",
  answer: "",
  updatedAt: null,
};

const DAYS_OPTIONS = [
  { value: "7", label: "Últimos 7 días" },
  { value: "30", label: "Últimos 30 días" },
  { value: "90", label: "Últimos 90 días" },
] as const;

export function KnowledgeTab() {
  const { user } = useAppShell();
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const [gapDays, setGapDays] = useState("30");
  const [gaps, setGaps] = useState<KnowledgeGap[] | null>(null);
  const [gapsError, setGapsError] = useState<string | null>(null);
  const [gapsLoading, setGapsLoading] = useState(true);

  const questionInputRef = useRef<HTMLInputElement>(null);
  const itemsSeq = useRef(0);
  const gapsSeq = useRef(0);
  const sessionTenantRef = useRef<string | null>(user?.tenantId ?? null);
  const { confirmDiscard } = useUnsavedChanges();

  useEffect(() => {
    if (user?.tenantId) sessionTenantRef.current = user.tenantId;
  }, [user?.tenantId]);

  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState !== "visible") return;
      const expected = sessionTenantRef.current;
      if (!expected) return;
      api<MeResponse>("me")
        .then((data) => {
          if ((data.user?.tenantId ?? null) !== expected) {
            setForm(EMPTY_FORM);
            setItems([]);
            setGaps([]);
            setError("Tu sesión cambió. Recarga la página para continuar.");
          }
        })
        .catch(() => {});
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const dirty = useMemo(() => {
    if (!form.id) {
      return Boolean(form.category.trim() || form.question.trim() || form.answer.trim());
    }
    const original = items?.find((item) => item.id === form.id);
    if (!original) return true;
    return (
      form.category.trim() !== original.category ||
      form.locale !== original.locale ||
      form.question.trim() !== original.question ||
      form.answer.trim() !== original.answer
    );
  }, [form, items]);

  const discardForm = useCallback(() => {
    setForm(EMPTY_FORM);
    setError(null);
    setIssues([]);
    setNotice(null);
  }, []);

  useUnsavedChangesGuard(dirty, discardForm);

  const loadItems = useCallback((options?: { keepError?: boolean }) => {
    const seq = ++itemsSeq.current;
    api<{ items: KnowledgeItem[] }>("knowledge")
      .then((data) => {
        if (seq !== itemsSeq.current) return;
        setItems(data.items);
        if (!options?.keepError) setError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== itemsSeq.current) return;
        setError(messageFromBody(cause, "No se pudieron cargar las preguntas."));
      });
  }, []);

  const verifyTenant = useCallback(async (): Promise<boolean> => {
    try {
      const data = await api<MeResponse>("me");
      const current = data.user?.tenantId ?? null;
      const expected = sessionTenantRef.current;
      if (!expected || current !== expected) {
        setForm(EMPTY_FORM);
        setItems([]);
        setGaps([]);
        setError("Tu sesión cambió. Recarga la página para continuar.");
        return false;
      }
      return true;
    } catch (cause) {
      setError(messageFromBody(cause, "No se pudo verificar la sesión."));
      return false;
    }
  }, []);

  const loadGaps = useCallback(() => {
    const seq = ++gapsSeq.current;
    api<{ gaps: KnowledgeGap[] }>(`knowledge-gaps?days=${encodeURIComponent(gapDays)}`)
      .then((data) => {
        if (seq !== gapsSeq.current) return;
        setGaps(data.gaps);
        setGapsError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== gapsSeq.current) return;
        setGapsError(messageFromBody(cause, "No se pudieron cargar las preguntas sin respuesta."));
      })
      .finally(() => {
        if (seq === gapsSeq.current) setGapsLoading(false);
      });
  }, [gapDays]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    loadGaps();
  }, [loadGaps]);

  function clearFeedback() {
    setError(null);
    setIssues([]);
    setNotice(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!(await verifyTenant())) return;
    setPending(true);
    clearFeedback();

    const basePayload = {
      locale: form.locale,
      category: form.category.trim(),
      question: form.question.trim(),
      answer: form.answer.trim(),
    };
    const payload =
      form.id && form.updatedAt
        ? { ...basePayload, expectedUpdatedAt: form.updatedAt }
        : basePayload;

    try {
      if (form.id) {
        await api(`knowledge/${form.id}`, { method: "PATCH", body: payload });
        setNotice("Pregunta actualizada.");
      } else {
        await api("knowledge", { method: "POST", body: payload });
        setNotice("Pregunta guardada.");
      }
      setForm((previous) => (previous === form ? EMPTY_FORM : previous));
      loadItems();
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) {
        setIssues(found);
      } else {
        setError(messageFromBody(cause, "No se pudo guardar la pregunta."));
        if (cause instanceof ApiError && cause.status === 409) {
          loadItems({ keepError: true });
        }
      }
    } finally {
      setPending(false);
    }
  }

  async function archive(item: KnowledgeItem) {
    if (!(await verifyTenant())) return;
    clearFeedback();
    try {
      await api(`knowledge/${item.id}`, { method: "DELETE" });
      if (form.id === item.id) setForm(EMPTY_FORM);
      setNotice("Pregunta archivada.");
      loadItems();
    } catch (cause) {
      setError(messageFromBody(cause, "No se pudo archivar la pregunta."));
    }
  }

  async function publish(item: KnowledgeItem) {
    if (!(await verifyTenant())) return;
    clearFeedback();
    setPublishingId(item.id);
    try {
      await api(`knowledge/${item.id}`, {
        method: "PATCH",
        body: { status: "published", expectedUpdatedAt: item.updatedAt },
      });
      setNotice("Pregunta publicada.");
      loadItems();
    } catch (cause) {
      setError(messageFromBody(cause, "No se pudo publicar la pregunta."));
      loadItems({ keepError: true });
    } finally {
      setPublishingId(null);
    }
  }

  function edit(item: KnowledgeItem) {
    const applyEdit = () => {
      clearFeedback();
      setForm({
        id: item.id,
        category: item.category,
        locale: item.locale,
        question: item.question,
        answer: item.answer,
        updatedAt: item.updatedAt,
      });
      window.scrollTo({ top: 0 });
    };
    if (dirty) confirmDiscard(applyEdit);
    else applyEdit();
  }

  function applyGapAsQuestion(gap: KnowledgeGap) {
    const question = gap.sampleQuestion?.trim() || gap.normalizedQuestion?.trim() || "";
    if (!question) return;
    const applyGap = () => {
      clearFeedback();
      setForm((previous) => ({
        ...EMPTY_FORM,
        locale: gap.locale === "en" ? "en" : gap.locale === "es" ? "es" : previous.locale,
        question,
      }));
      requestAnimationFrame(() => {
        questionInputRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
        questionInputRef.current?.focus();
      });
    };
    if (dirty) confirmDiscard(applyGap);
    else applyGap();
  }

  function retryGaps() {
    setGapsLoading(true);
    loadGaps();
  }

  function changeGapDays(value: string) {
    setGapDays(value);
    setGapsLoading(true);
    setGaps(null);
  }

  if (!items && !error) {
    return <p className="loading">Cargando conocimiento…</p>;
  }

  return (
    <div className="stack">
      <h2 className="section-title flush">Conocimiento</h2>

      {error ? (
        <div className="error-box" role="alert">
          <p className="flush">{error}</p>
          {!items ? (
            <button
              type="button"
              className="btn btn-secondary mt-8"
              onClick={() => {
                setError(null);
                loadItems();
              }}
            >
              Reintentar
            </button>
          ) : null}
        </div>
      ) : null}
      {notice ? (
        <p className="notice flush" role="status">
          {notice}
        </p>
      ) : null}

      <section className="stack">
        <div>
          <h2 className="section-title flush">{form.id ? "Editar pregunta" : "Nueva pregunta"}</h2>
          <p className="meta mt-4">
            El asistente solo responde con preguntas publicadas.
          </p>
        </div>

        <form onSubmit={submit} className="stack">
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

          <div className="field-row">
            <div>
              <label className="label" htmlFor="categoria">
                Categoría
              </label>
              <input
                id="categoria"
                className="input"
                value={form.category}
                placeholder="Servicios"
                disabled={pending}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="idioma">
                Idioma
              </label>
              <select
                id="idioma"
                className="select"
                value={form.locale}
                disabled={pending}
                onChange={(event) => setForm({ ...form, locale: event.target.value })}
              >
                <option value="es">Español</option>
                <option value="en">Inglés</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="pregunta">
              Pregunta
            </label>
            <input
              id="pregunta"
              ref={questionInputRef}
              className="input"
              value={form.question}
              placeholder="¿Tienen kayaks?"
              disabled={pending}
              onChange={(event) => setForm({ ...form, question: event.target.value })}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="respuesta">
              Respuesta aprobada
            </label>
            <textarea
              id="respuesta"
              className="textarea"
              value={form.answer}
              placeholder="Sí, dos kayaks están incluidos."
              disabled={pending}
              onChange={(event) => setForm({ ...form, answer: event.target.value })}
            />
          </div>

          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Guardando…" : "Guardar"}
            </button>
            {form.id ? (
              <button
                type="button"
                className="btn-link"
                disabled={pending}
                onClick={() => {
                  clearFeedback();
                  setForm(EMPTY_FORM);
                }}
              >
                Cancelar
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <hr className="hairline flush" />

      <section className="stack">
        <div className="row-between">
          <div>
            <h2 className="section-title flush">Preguntas sin respuesta</h2>
            <p className="meta mt-4">
              Temas que el asistente no pudo responder con el conocimiento publicado.
            </p>
          </div>
          <div className="row">
            <label className="meta" htmlFor="gaps-days">
              Periodo
            </label>
            <select
              id="gaps-days"
              className="select select-inline"
              value={gapDays}
              onChange={(event) => changeGapDays(event.target.value)}
            >
              {DAYS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {gapsError && !gaps ? (
          <div className="error-box" role="alert">
            <p className="flush">{gapsError}</p>
            <button type="button" className="btn btn-secondary mt-8" onClick={retryGaps}>
              Reintentar
            </button>
          </div>
        ) : null}

        {gapsError && gaps ? (
          <div className="error-box" role="alert">
            <p className="flush">{gapsError}</p>
            <button type="button" className="btn btn-secondary mt-8" onClick={retryGaps}>
              Reintentar
            </button>
          </div>
        ) : null}

        {gapsLoading && !gaps ? <p className="loading">Cargando preguntas sin respuesta…</p> : null}

        {gaps && gaps.length === 0 ? (
          <p className="empty">
            Sin preguntas sin respuesta en los últimos {gapDays} días.
          </p>
        ) : null}

        {gaps && gaps.length > 0 ? (
          <ul className="gap-list">
            {gaps.map((gap, index) => {
              const question =
                gap.sampleQuestion?.trim() || gap.normalizedQuestion?.trim() || "";
              return (
                <li className="gap-card" key={`${gap.normalizedQuestion ?? "gap"}:${gap.locale ?? ""}:${index}`}>
                  <div className="gap-main">
                    <span className="gap-question">
                      {question || "Pregunta sin texto"}
                    </span>
                    <span className="meta">
                      {gap.count} {gap.count === 1 ? "vez" : "veces"}
                      {" · "}
                      {gap.locale === "en" ? "Inglés" : gap.locale === "es" ? "Español" : "—"}
                      {" · "}
                      {gap.lastSeen ? formatDateTime(gap.lastSeen) : "—"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!question || pending}
                    onClick={() => applyGapAsQuestion(gap)}
                  >
                    Usar como pregunta
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      <hr className="hairline flush" />

      <section className="stack">
        <h2 className="section-title flush">Preguntas guardadas</h2>

        {items && items.length === 0 ? (
          <p className="empty">Aún no hay preguntas guardadas. Agrega la primera arriba.</p>
        ) : items ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Categoría</th>
                  <th scope="col">Idioma</th>
                  <th scope="col">Pregunta</th>
                  <th scope="col">Respuesta</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.category}</td>
                    <td className="muted">{item.locale === "en" ? "Inglés" : "Español"}</td>
                    <td>{item.question}</td>
                    <td className="muted">{item.answer}</td>
                    <td>
                      <span className={`badge badge-${item.status}`}>
                        {item.status === "draft" ? "Borrador" : "Publicada"}
                      </span>
                    </td>
                    <td>
                      <span className="row row-tight action-row">
                        {item.status === "draft" ? (
                          <button
                            type="button"
                            className="btn-link"
                            disabled={publishingId === item.id || pending}
                            onClick={() => publish(item)}
                          >
                            {publishingId === item.id ? "Publicando…" : "Publicar"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn-link"
                          disabled={pending}
                          onClick={() => edit(item)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn-link"
                          disabled={pending || publishingId === item.id}
                          onClick={() => archive(item)}
                        >
                          Archivar
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
