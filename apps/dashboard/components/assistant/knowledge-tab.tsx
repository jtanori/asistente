"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import {
  clearKnowledgeDraft,
  clearKnowledgeDraftIfMatches,
  readKnowledgeDraft,
  writeKnowledgeDraft,
} from "@/lib/knowledge-draft";
import { useAppShell } from "@/components/app-shell-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { EmptyState, ErrorState, FormErrorSummary, InlineNotice, LoadingState } from "@/components/ui";
import {
  useUnsavedChanges,
  useUnsavedChangesGuard,
} from "@/components/unsaved-changes-provider";
import type { ApiIssue, KnowledgeGap, KnowledgeItem } from "@/lib/types";

type FormState = import("@/lib/knowledge-draft").KnowledgeDraft;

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

interface KnowledgeConflict {
  itemId: string;
  serverItem: KnowledgeItem;
  identity: string | null;
}

function isKnowledgeConflictError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    Boolean(
      error.body &&
        typeof error.body === "object" &&
        (error.body as { error?: unknown }).error === "conflict",
    )
  );
}

const CONFLICT_FETCH_TIMEOUT_MS = 10_000;

async function fetchKnowledgeConflictSnapshot(
  itemId: string,
  signal?: AbortSignal,
): Promise<{
  items: KnowledgeItem[];
  current: KnowledgeItem | null;
}> {
  const activePromise = api<{ items: KnowledgeItem[] }>("knowledge", { signal });
  const directPromise = api<{ item: KnowledgeItem }>(
    `knowledge/${encodeURIComponent(itemId)}`,
    { signal },
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });
  const [active, direct] = await Promise.all([activePromise, directPromise]);
  let current = direct?.item ?? null;
  if (!current) {
    // Compatibility fallback for responses without the direct lookup.
    const archived = await api<{ items: KnowledgeItem[] }>("knowledge?status=archived", {
      signal,
    });
    current = archived.items.find((item) => item.id === itemId) ?? null;
  }
  // Never merge recovery-only archived records into the active saved list.
  return { items: active.items, current };
}

function statusLabel(status: string): string {
  if (status === "draft") return "Borrador";
  if (status === "archived") return "Archivada";
  return "Publicada";
}

export function KnowledgeTab() {
  const { user, tenantTimezone } = useAppShell();
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [conflict, setConflict] = useState<KnowledgeConflict | null>(null);

  const [gapDays, setGapDays] = useState("30");
  const [gaps, setGaps] = useState<KnowledgeGap[] | null>(null);
  const [gapsError, setGapsError] = useState<string | null>(null);
  const [gapsLoading, setGapsLoading] = useState(true);

  const questionInputRef = useRef<HTMLInputElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const formRef = useRef(form);
  const mountedRef = useRef(true);
  const draftRestoredRef = useRef<string | null>(null);
  const itemsSeq = useRef(0);
  const gapsSeq = useRef(0);
  const publishingRef = useRef<string | null>(null);
  const { confirmDiscard } = useUnsavedChanges();
  const { verifySessionBeforeWrite } = useSessionGuard();

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  useEffect(() => {
    if (issues.length > 0) errorSummaryRef.current?.focus();
  }, [issues]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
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
    setConflict(null);
    setError(null);
    setIssues([]);
    setNotice(null);
  }, []);

  useUnsavedChangesGuard(dirty, discardForm);

  const draftIdentity =
    user?.tenantId && user?.id ? `${user.tenantId}:${user.id}` : null;

  const loadItems = useCallback(
    (options?: { keepError?: boolean }) => {
      const seq = ++itemsSeq.current;
      const tenantId = user?.tenantId;
      const userId = user?.id;
      const identity = tenantId && userId ? `${tenantId}:${userId}` : null;
      api<{ items: KnowledgeItem[] }>("knowledge")
        .then((data) => {
          if (seq !== itemsSeq.current) return;
          setItems(data.items);
          if (!options?.keepError) setError(null);
          if (identity && draftRestoredRef.current !== identity) {
            draftRestoredRef.current = identity;
            if (formRef.current === EMPTY_FORM) {
              const draft = readKnowledgeDraft(tenantId, userId);
              if (draft) {
                setForm(draft);
                setNotice("Recuperamos un borrador sin guardar.");
              }
            } else if (tenantId && userId) {
              // The operator kept typing while the initial load failed; make
              // the preserved form durable now that draft storage is ready.
              writeKnowledgeDraft(tenantId, userId, formRef.current);
            }
          }
        })
        .catch((cause: unknown) => {
          if (seq !== itemsSeq.current) return;
          setError(
            cause instanceof ApiError && cause.status >= 500
              ? "No se pudieron cargar las preguntas."
              : messageFromBody(cause, "No se pudieron cargar las preguntas."),
          );
        });
    },
    [user?.tenantId, user?.id],
  );

  useEffect(() => {
    const tenantId = user?.tenantId;
    const userId = user?.id;
    if (!tenantId || !userId || !draftIdentity || draftRestoredRef.current !== draftIdentity) {
      return;
    }
    if (dirty) writeKnowledgeDraft(tenantId, userId, form);
    else clearKnowledgeDraft(tenantId, userId);
  }, [dirty, draftIdentity, form, user?.tenantId, user?.id]);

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
    const submittedForm = form;
    setPending(true);
    clearFeedback();

    try {
      if (!(await verifySessionBeforeWrite())) return;
      // Abort if the operator discarded/replaced the form while /me was in flight.
      if (!mountedRef.current || formRef.current !== submittedForm) return;

      const basePayload = {
        locale: submittedForm.locale,
        category: submittedForm.category.trim(),
        question: submittedForm.question.trim(),
        answer: submittedForm.answer.trim(),
      };
      const payload =
        submittedForm.id && submittedForm.updatedAt
          ? { ...basePayload, expectedUpdatedAt: submittedForm.updatedAt }
          : basePayload;

      const submittedTenant = user?.tenantId;
      const submittedUser = user?.id;
      if (submittedForm.id) {
        await api(`knowledge/${submittedForm.id}`, { method: "PATCH", body: payload });
        clearKnowledgeDraftIfMatches(
          submittedTenant ?? undefined,
          submittedUser ?? undefined,
          submittedForm,
        );
        if (!mountedRef.current) return;
        setNotice("Pregunta actualizada.");
      } else {
        await api("knowledge", { method: "POST", body: payload });
        clearKnowledgeDraftIfMatches(
          submittedTenant ?? undefined,
          submittedUser ?? undefined,
          submittedForm,
        );
        if (!mountedRef.current) return;
        setNotice("Pregunta guardada.");
      }
      setConflict(null);
      setForm((previous) => (previous === submittedForm ? EMPTY_FORM : previous));
      loadItems();
    } catch (cause) {
      if (!mountedRef.current) return;
      if (isKnowledgeConflictError(cause) && submittedForm.id) {
        const seq = ++itemsSeq.current;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), CONFLICT_FETCH_TIMEOUT_MS);
        try {
          const snapshot = await fetchKnowledgeConflictSnapshot(
            submittedForm.id,
            controller.signal,
          );
          if (!mountedRef.current || seq !== itemsSeq.current) return;
          setItems(snapshot.items);
          if (formRef.current.id !== submittedForm.id) return;
          if (!snapshot.current) {
            setError(
              "No se pudo cargar la versión actual de esta pregunta. Tu texto local se conserva; actualiza la lista antes de continuar.",
            );
            return;
          }
          setConflict({
            itemId: snapshot.current.id,
            serverItem: snapshot.current,
            identity: draftIdentity,
          });
          setError(null);
          setIssues([]);
          setNotice(null);
        } catch (refreshCause) {
          if (!mountedRef.current || seq !== itemsSeq.current) return;
          if (refreshCause instanceof Error && refreshCause.name === "AbortError") {
            setError(
              "No se pudo cargar la versión actual a tiempo. Tu texto local se conserva; intenta de nuevo.",
            );
          } else {
            setError("Otra persona actualizó la pregunta. Recarga la lista antes de reintentar.");
          }
          loadItems({ keepError: true });
        } finally {
          clearTimeout(timeout);
        }
        return;
      }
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
      if (mountedRef.current) setPending(false);
    }
  }

  async function archive(item: KnowledgeItem) {
    if (publishingRef.current !== null) return;
    const snapshot = formRef.current;
    clearFeedback();
    try {
      if (!(await verifySessionBeforeWrite())) return;
      await api(`knowledge/${item.id}`, { method: "DELETE" });
      if (!mountedRef.current) return;
      setForm((previous) =>
        previous === snapshot && snapshot.id === item.id ? EMPTY_FORM : previous,
      );
      setConflict((previous) => (previous?.itemId === item.id ? null : previous));
      setNotice("Pregunta archivada.");
      loadItems();
    } catch (cause) {
      if (!mountedRef.current) return;
      setError(messageFromBody(cause, "No se pudo archivar la pregunta."));
    }
  }

  async function publish(item: KnowledgeItem) {
    if (publishingRef.current !== null || form.id === item.id) return;
    publishingRef.current = item.id;
    setPublishingId(item.id);
    clearFeedback();
    try {
      if (!(await verifySessionBeforeWrite())) return;
      await api(`knowledge/${item.id}`, {
        method: "PATCH",
        body: { status: "published", expectedUpdatedAt: item.updatedAt },
      });
      if (!mountedRef.current) return;
      setNotice("Pregunta publicada.");
      loadItems();
    } catch (cause) {
      if (!mountedRef.current) return;
      setError(messageFromBody(cause, "No se pudo publicar la pregunta."));
      loadItems({ keepError: true });
    } finally {
      if (publishingRef.current === item.id) publishingRef.current = null;
      if (mountedRef.current) setPublishingId(null);
    }
  }

  function edit(item: KnowledgeItem) {
    if (publishingRef.current !== null) return;
    const applyEdit = () => {
      clearFeedback();
      setConflict(null);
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
      setConflict(null);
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

  function adoptCurrentRevision() {
    if (!conflict || pending) return;
    const current = formRef.current;
    if (current.id !== conflict.itemId) {
      setConflict(null);
      return;
    }
    const adopted = { ...current, updatedAt: conflict.serverItem.updatedAt };
    formRef.current = adopted;
    setForm(adopted);
    setConflict(null);
    setError(null);
    setIssues([]);
    setNotice("Revisión actual adoptada. Revisa tu texto y guarda de nuevo.");
  }

  function loadServerVersion() {
    if (!conflict || pending) return;
    const item = conflict.serverItem;
    const loaded: FormState = {
      id: item.id,
      category: item.category,
      locale: item.locale,
      question: item.question,
      answer: item.answer,
      updatedAt: item.updatedAt,
    };
    formRef.current = loaded;
    setForm(loaded);
    setConflict(null);
    setError(null);
    setIssues([]);
    setNotice("Versión actual cargada.");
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
    return <LoadingState label="Cargando conocimiento…" variant="block" />;
  }

  const issueFor = (path: string) => issues.find((issue) => issue.path === path)?.message;
  const activeConflict =
    conflict && conflict.identity === draftIdentity && form.id === conflict.itemId
      ? conflict
      : null;

  function itemActions(item: KnowledgeItem) {
    return (
      <span className="row row-tight action-row">
        {item.status === "draft" ? (
          <button
            type="button"
            className="btn-link"
            disabled={publishingId !== null || pending || form.id === item.id}
            onClick={() => publish(item)}
          >
            {publishingId === item.id ? "Publicando…" : "Publicar"}
          </button>
        ) : null}
        <button
          type="button"
          className="btn-link"
          disabled={pending || publishingId !== null}
          onClick={() => edit(item)}
        >
          Editar
        </button>
        <button
          type="button"
          className="btn-link"
          disabled={pending || publishingId !== null}
          onClick={() => archive(item)}
        >
          Archivar
        </button>
      </span>
    );
  }

  return (
    <div className="stack">
      <h2 className="section-title flush">Conocimiento</h2>

      {error ? (
        <ErrorState
          message={error}
          onRetry={
            !items
              ? () => {
                  setError(null);
                  loadItems();
                }
              : undefined
          }
        />
      ) : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      <section className="stack">
        <div>
          <h2 className="section-title flush">{form.id ? "Editar pregunta" : "Nueva pregunta"}</h2>
          <p className="meta mt-4">
            El asistente solo responde con preguntas publicadas.
          </p>
        </div>

        {activeConflict ? (
          <div className="error-box stack" role="alert" aria-live="assertive">
            <p className="state-title flush">Otra persona actualizó esta pregunta</p>
            <p className="state-message flush">
              Tu texto local se conserva. Revisa la versión actual y decide cómo continuar
              antes de guardar.
            </p>
            <div className="stack">
              <p className="meta flush">
                Versión actual · {formatDateTime(activeConflict.serverItem.updatedAt, tenantTimezone)} ·{" "}
                {statusLabel(activeConflict.serverItem.status)}
              </p>
              <p className="flush">
                <strong>Pregunta:</strong> {activeConflict.serverItem.question}
              </p>
              <p className="flush">
                <strong>Respuesta:</strong> {activeConflict.serverItem.answer}
              </p>
              <p className="meta flush">
                Categoría: {activeConflict.serverItem.category} · Idioma:{" "}
                {activeConflict.serverItem.locale === "en" ? "Inglés" : "Español"}
              </p>
            </div>
            <div className="row">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={pending}
                onClick={adoptCurrentRevision}
              >
                Usar revisión actual con mi texto
              </button>
              <button
                type="button"
                className="btn-link"
                disabled={pending}
                onClick={loadServerVersion}
              >
                Descartar mi texto y cargar versión actual
              </button>
            </div>
          </div>
        ) : null}

        <form onSubmit={submit} className="stack">
          <FormErrorSummary ref={errorSummaryRef} issues={issues} />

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
                aria-invalid={issueFor("category") ? true : undefined}
                aria-describedby={issueFor("category") ? "err-category" : undefined}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
              {issueFor("category") ? (
                <p id="err-category" className="error-text">
                  {issueFor("category")}
                </p>
              ) : null}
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
                aria-invalid={issueFor("locale") ? true : undefined}
                aria-describedby={issueFor("locale") ? "err-locale" : undefined}
                onChange={(event) => setForm({ ...form, locale: event.target.value })}
              >
                <option value="es">Español</option>
                <option value="en">Inglés</option>
              </select>
              {issueFor("locale") ? (
                <p id="err-locale" className="error-text">
                  {issueFor("locale")}
                </p>
              ) : null}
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
              aria-invalid={issueFor("question") ? true : undefined}
              aria-describedby={issueFor("question") ? "err-question" : undefined}
              onChange={(event) => setForm({ ...form, question: event.target.value })}
            />
            {issueFor("question") ? (
              <p id="err-question" className="error-text">
                {issueFor("question")}
              </p>
            ) : null}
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
              aria-invalid={issueFor("answer") ? true : undefined}
              aria-describedby={issueFor("answer") ? "err-answer" : undefined}
              onChange={(event) => setForm({ ...form, answer: event.target.value })}
            />
            {issueFor("answer") ? (
              <p id="err-answer" className="error-text">
                {issueFor("answer")}
              </p>
            ) : null}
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
                onClick={discardForm}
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

        {gapsError ? <ErrorState message={gapsError} onRetry={retryGaps} /> : null}

        {gapsLoading && !gaps ? (
          <LoadingState label="Cargando preguntas sin respuesta…" />
        ) : null}

        {gaps && gaps.length === 0 ? (
          <EmptyState
            description={`Sin preguntas sin respuesta en los últimos ${gapDays} días.`}
          />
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
                      {gap.lastSeen ? formatDateTime(gap.lastSeen, tenantTimezone) : "—"}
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
          <EmptyState description="Aún no hay preguntas guardadas. Agrega la primera arriba." />
        ) : items ? (
          <>
            <div className="table-wrap knowledge-table">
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
                          {statusLabel(item.status)}
                        </span>
                      </td>
                      <td>{itemActions(item)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="knowledge-cards" aria-label="Conocimiento guardado">
              {items.map((item) => (
                <li className="knowledge-card" key={item.id}>
                  <div className="row-between">
                    <strong>{item.question}</strong>
                    <span className={`badge badge-${item.status}`}>
                      {statusLabel(item.status)}
                    </span>
                  </div>
                  <p className="muted flush">{item.answer}</p>
                  <p className="meta flush">
                    {item.category} · {item.locale === "en" ? "Inglés" : "Español"}
                  </p>
                  <div className="knowledge-card-actions">{itemActions(item)}</div>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}
