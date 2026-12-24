"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { INTENT_LABELS } from "@/lib/format";
import {
  LEAD_FIELD_LABELS,
  PREVIEW_EXAMPLES,
  PREVIEW_TEXT_MAX,
  answerTypeLabel,
  languageLabel,
  trimPreviewHistory,
} from "@/lib/preview";
import type {
  PreviewContext,
  PreviewHistoryTurn,
  PreviewResponse,
  PreviewSkipReason,
} from "@/lib/types";

interface PreviewEntry {
  id: string;
  role: "user" | "assistant" | "notice";
  content: string;
  response?: PreviewResponse;
  skipReason?: PreviewSkipReason;
}

interface LastAttempt {
  text: string;
  history: PreviewHistoryTurn[];
  entryId: string;
}

function previewErrorMessage(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.status === 429) return "Demasiadas pruebas seguidas; espera un momento.";
    if (cause.status === 409) return "Guarda o publica una configuración para probar.";
    if (cause.status === 422) return "Revisa el texto de la prueba e intenta de nuevo.";
    if (cause.status >= 500) return "No se pudo generar la respuesta. Intenta de nuevo.";
  }
  return "No se pudo conectar con el asistente. Intenta de nuevo.";
}

function skipNoticeText(reason: PreviewSkipReason | undefined): string {
  if (reason === "assistant_disabled") {
    return "El asistente está desactivado en la configuración.";
  }
  if (reason === "auto_reply_disabled") {
    return "Las respuestas automáticas están desactivadas en la configuración.";
  }
  return "El asistente no respondería con la configuración actual.";
}

function ResponseMeta({ response }: { response: PreviewResponse }) {
  const leadText = response.lead
    ? [
        response.lead.name ? `Nombre: ${response.lead.name}` : null,
        response.lead.service ? `Servicio: ${response.lead.service}` : null,
        response.lead.date ? `Fecha: ${response.lead.date}` : null,
        response.lead.partySize !== null ? `Personas: ${response.lead.partySize}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const missingText = response.missingFields
    .map((field) => LEAD_FIELD_LABELS[field] ?? field)
    .join(", ");

  return (
    <div className="preview-meta">
      <div className="row preview-badges">
        {response.language ? (
          <span className="badge">{languageLabel(response.language)}</span>
        ) : null}
        {response.intent ? (
          <span className="badge">{INTENT_LABELS[response.intent] ?? response.intent}</span>
        ) : null}
        {response.answerType ? (
          <span className="badge">{answerTypeLabel(response.answerType)}</span>
        ) : null}
        <span className="badge">
          {response.wouldHandoff ? "Pasaría a persona: Sí" : "Pasaría a persona: No"}
        </span>
        {response.tier === 0 ? <span className="badge">Respuesta rápida</span> : null}
      </div>

      {response.sources.length > 0 ? (
        <div className="preview-sources">
          <p className="meta flush">Fuentes usadas:</p>
          <ul>
            {response.sources.map((source) => (
              <li key={source.id}>
                <span>{source.question}</span>{" "}
                <span className={`badge badge-${source.status}`}>
                  {source.status === "draft" ? "Borrador" : "Publicada"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {response.lead || response.missingFields.length > 0 ? (
        <div className="preview-lead">
          <p className="meta flush">Datos de cliente que detectaría (sin guardar):</p>
          {leadText ? <p className="flush">{leadText}</p> : null}
          {missingText ? <p className="meta flush">Faltarían: {missingText}</p> : null}
        </div>
      ) : null}

      {response.handoffReason ? (
        <p className="meta flush">Motivo de traspaso: {response.handoffReason}</p>
      ) : null}
    </div>
  );
}

export function PreviewTab({
  embedded = false,
  onPreviewSuccess,
}: {
  embedded?: boolean;
  onPreviewSuccess?: () => void;
} = {}) {
  const [entries, setEntries] = useState<PreviewEntry[]>([]);
  const [history, setHistory] = useState<PreviewHistoryTurn[]>([]);
  const [context, setContext] = useState<PreviewContext | null>(null);
  const [composer, setComposer] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<LastAttempt | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const counterRef = useRef(0);

  useEffect(() => {
    if (!stickToBottomRef.current) return;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    threadEndRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [entries.length]);

  function handleThreadScroll(): void {
    const thread = threadRef.current;
    if (!thread) return;
    stickToBottomRef.current =
      thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80;
  }

  function nextEntryId(): string {
    counterRef.current += 1;
    return `preview-${counterRef.current}`;
  }

  async function runPreview(
    text: string,
    priorHistory: PreviewHistoryTurn[],
    retryEntryId?: string,
  ): Promise<void> {
    const trimmed = text.trim();
    const requestHistory = trimPreviewHistory(priorHistory);
    const entryId = retryEntryId ?? nextEntryId();
    if (!retryEntryId) {
      stickToBottomRef.current = true;
      setEntries((previous) => [
        ...previous,
        { id: entryId, role: "user", content: trimmed },
      ]);
    }
    setLastAttempt({ text: trimmed, history: requestHistory, entryId });
    setPending(true);
    setError(null);

    try {
      const response = await api<PreviewResponse>("assistant/preview", {
        method: "POST",
        body: { text: trimmed, history: requestHistory },
      });
      setContext(response.context);
      if (!response.wouldReply) {
        setEntries((previous) => [
          ...previous,
          {
            id: nextEntryId(),
            role: "notice",
            content: "",
            skipReason: response.skipReason ?? "assistant_disabled",
            response,
          },
        ]);
        setLastAttempt(null);
        return;
      }
      const reply = response.reply ?? "";
      setEntries((previous) => [
        ...previous,
        { id: nextEntryId(), role: "assistant", content: reply, response },
      ]);
      setHistory(
        trimPreviewHistory([
          ...requestHistory,
          { role: "user", content: trimmed },
          { role: "assistant", content: reply },
        ]),
      );
      setLastAttempt(null);
      if (response.wouldReply && reply.trim().length > 0) {
        onPreviewSuccess?.();
      }
    } catch (cause) {
      setError(previewErrorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  function submit(): void {
    if (pending) return;
    const text = composer.trim();
    if (!text) return;
    setComposer("");
    void runPreview(text, history);
  }

  function retry(): void {
    if (!lastAttempt || pending) return;
    void runPreview(lastAttempt.text, lastAttempt.history, lastAttempt.entryId);
  }

  function resetConversation(): void {
    if (pending) return;
    stickToBottomRef.current = true;
    setEntries([]);
    setHistory([]);
    setContext(null);
    setError(null);
    setLastAttempt(null);
    setComposer("");
    textareaRef.current?.focus();
  }

  function fillExample(text: string): void {
    setComposer(text);
    setError(null);
    textareaRef.current?.focus();
  }

  return (
    <div className="stack preview-panel">
      <div className="row-between">
        <div>
          {embedded ? null : (
            <h2 className="section-title flush">Probar asistente</h2>
          )}
          <p className="meta flush">
            Simulación local: no se envía por WhatsApp ni se guarda la conversación.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={resetConversation}
          disabled={pending || (entries.length === 0 && error === null)}
        >
          Nueva conversación
        </button>
      </div>

      <div className="preview-context" aria-live="polite">
        {context ? (
          <>
            <span
              className={`badge ${
                context.configSource === "draft" ? "badge-draft" : "badge-published"
              }`}
            >
              {context.configSource === "draft"
                ? `Probando borrador guardado${
                    context.configVersion ? ` v${context.configVersion}` : ""
                  } (no publicado)`
                : "Usando configuración publicada"}
            </span>
            <span className="meta">
              Conocimiento: {context.knowledgePublished} publicadas · {context.knowledgeDraft}{" "}
              borradores
            </span>
          </>
        ) : (
          <span className="meta">
            Se probará la configuración borrador guardada o, si no hay, la publicada.
          </span>
        )}
      </div>
      <p className="meta flush">
        Para probar cambios sin guardar, guarda primero un borrador en Configuración.
      </p>
      {context && context.knowledgeDraft > 0 ? (
        <p className="preview-draft-note">
          La prueba incluye borradores de conocimiento; no se usan en producción hasta
          publicarse.
        </p>
      ) : null}

      {entries.length === 0 ? (
        <div className="preview-empty">
          <p className="muted flush">Escribe una pregunta o prueba uno de estos ejemplos.</p>
          <div className="row preview-examples">
            {PREVIEW_EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                className="btn btn-secondary"
                onClick={() => fillExample(example.text)}
                disabled={pending}
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={threadRef}
          className="thread preview-thread"
          onScroll={handleThreadScroll}
        >
          {entries.map((entry) => {
            if (entry.role === "user") {
              return (
                <div
                  key={entry.id}
                  className="message message-customer"
                  data-preview-role="user"
                >
                  <div className="bubble">{entry.content}</div>
                  <span className="caption">Tú</span>
                </div>
              );
            }
            if (entry.role === "assistant") {
              return (
                <div
                  key={entry.id}
                  className="message message-assistant"
                  data-preview-role="assistant"
                >
                  <div className="bubble">{entry.content}</div>
                  <span className="caption">Asistente (simulación)</span>
                  {entry.response ? <ResponseMeta response={entry.response} /> : null}
                </div>
              );
            }
            return (
              <div
                key={entry.id}
                className="message message-customer preview-skip"
                data-preview-role="notice"
                role="status"
              >
                <div className="preview-skip-box">
                  <p className="flush">{skipNoticeText(entry.skipReason)}</p>
                  <Link
                    href="/asistente?tab=configuracion"
                    className="btn btn-secondary mt-8"
                  >
                    Ir a Configuración
                  </Link>
                </div>
              </div>
            );
          })}
          <div ref={threadEndRef} aria-hidden="true" />
        </div>
      )}

      {pending ? (
        <p className="loading" role="status">
          Probando respuesta…
        </p>
      ) : null}

      {error ? (
        <div className="error-box" role="alert">
          <p className="flush">{error}</p>
          {lastAttempt ? (
            <button
              type="button"
              className="btn btn-secondary mt-8"
              onClick={retry}
              disabled={pending}
            >
              Reintentar
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="field preview-composer">
        <label className="label" htmlFor="preview-question">
          Pregunta de prueba
        </label>
        <textarea
          id="preview-question"
          ref={textareaRef}
          className="textarea"
          rows={2}
          value={composer}
          maxLength={PREVIEW_TEXT_MAX}
          placeholder="Escribe una pregunta para el asistente…"
          disabled={pending}
          aria-describedby="preview-question-help"
          onChange={(event) => setComposer(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <div className="row-between">
          <p id="preview-question-help" className="meta flush">
            Enter envía · Shift+Enter hace un salto de línea
          </p>
          <span className="meta">
            {composer.length}/{PREVIEW_TEXT_MAX}
          </span>
        </div>
      </div>

      <div className="row">
        <button
          type="button"
          className="btn btn-primary"
          onClick={submit}
          disabled={pending || composer.trim().length === 0}
        >
          {pending ? "Enviando…" : "Enviar"}
        </button>
      </div>
    </div>
  );
}
