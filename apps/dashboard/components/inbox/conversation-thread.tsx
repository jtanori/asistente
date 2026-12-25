"use client";

import { useState, type FormEvent } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatTime, OWNER_DOT_CLASS, OWNER_LABELS } from "@/lib/format";
import type { ConversationDetail, MessageItem } from "@/lib/types";

const SENDER_LABELS: Record<string, string> = {
  customer: "Cliente",
  assistant: "Asistente",
  staff: "Tú",
};

function captionFor(message: MessageItem, timeZone: string): string {
  return `${SENDER_LABELS[message.sender] ?? message.sender} · ${formatTime(message.createdAt, timeZone)}`;
}

interface ConversationThreadProps {
  detail: ConversationDetail | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onRefresh: () => Promise<void> | void;
  onBack: () => void;
  onOpenContext: () => void;
}

export function ConversationThread({
  detail,
  loading,
  error,
  onRetry,
  onRefresh,
  onBack,
  onOpenContext,
}: ConversationThreadProps) {
  const tenantTimezone = useTenantTimezone();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<"takeover" | "send" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (error) {
    return (
      <section className="inbox-thread-panel" aria-label="Conversación">
        <button type="button" className="btn-link mobile-back" onClick={onBack}>
          Volver
        </button>
        <ErrorState message={error} onRetry={onRetry} />
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="inbox-thread-panel" aria-label="Conversación">
        <button type="button" className="btn-link mobile-back" onClick={onBack}>
          Volver
        </button>
        {loading ? (
          <LoadingState label="Cargando conversación…" />
        ) : (
          <EmptyState description="Selecciona una conversación." />
        )}
      </section>
    );
  }

  const { conversation, messages } = detail;
  const owned = conversation.owner === "human_owned";

  async function toggleOwnership() {
    setPending("takeover");
    setActionError(null);
    setNotice(null);
    try {
      await api(
        `conversations/${conversation.id}/${owned ? "release" : "takeover"}`,
        { method: "POST" },
      );
      await onRefresh();
      setNotice(
        owned
          ? "Conversación devuelta al asistente."
          : "Conversación tomada por una persona.",
      );
    } catch (cause) {
      const fallback = "No se pudo cambiar el estado de la conversación.";
      setActionError(
        cause instanceof ApiError && cause.status >= 500
          ? fallback
          : messageFromBody(cause, fallback),
      );
    } finally {
      setPending(null);
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setPending("send");
    setActionError(null);
    setNotice(null);
    try {
      await api(`conversations/${conversation.id}/messages`, {
        method: "POST",
        body: { text },
      });
      setDraft("");
      await onRefresh();
      setNotice("Mensaje procesado; revisa su estado en el hilo.");
    } catch (cause) {
      const fallback = "No se pudo enviar el mensaje.";
      setActionError(
        cause instanceof ApiError && cause.status >= 500
          ? fallback
          : messageFromBody(cause, fallback),
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="inbox-thread-panel" aria-label="Conversación">
      <div className="thread-header">
        <div className="thread-heading">
          <button type="button" className="btn-link mobile-back" onClick={onBack}>
            Volver
          </button>
          <h2 className="page-title thread-title">
            {conversation.contactName ?? "Sin nombre"}
          </h2>
          <div className="row mt-8">
            <span className="status">
              <span
                className={OWNER_DOT_CLASS[conversation.owner] ?? "dot"}
                aria-hidden="true"
              />
              {OWNER_LABELS[conversation.owner] ?? conversation.owner}
            </span>
            <span className="meta">{conversation.phone}</span>
          </div>
        </div>

        <div className="thread-actions">
          <button
            type="button"
            className="btn btn-secondary context-toggle"
            data-context-toggle
            onClick={onOpenContext}
          >
            Contexto
          </button>
          <button
            type="button"
            className={`btn ${owned ? "btn-secondary" : "btn-primary"}`}
            onClick={toggleOwnership}
            disabled={pending !== null}
          >
            {pending === "takeover"
              ? "Cargando…"
              : owned
                ? "Devolver al asistente"
                : "Tomar conversación"}
          </button>
        </div>
      </div>

      {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      <div
        className="thread"
        role="log"
        aria-label="Hilo de conversación"
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.length === 0 ? (
          <p className="empty">Todavía no hay mensajes en esta conversación.</p>
        ) : (
          messages.map((message) => {
            const customer = message.sender === "customer";
            const assistant = message.sender === "assistant";
            const failed = message.status === "failed";
            return (
              <article
                key={message.id}
                data-sender={message.sender}
                className={`message ${
                  customer
                    ? "message-customer"
                    : assistant
                      ? "message-assistant"
                      : "message-staff"
                }`}
              >
                <div className="bubble">{message.body}</div>
                <div className="caption">
                  {captionFor(message, tenantTimezone)}
                  {failed ? <span className="text-danger"> · No se entregó</span> : null}
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="thread-composer">
        {owned ? (
          <form className="composer" onSubmit={send}>
            <label className="label visually-hidden" htmlFor="respuesta">
              Mensaje
            </label>
            <textarea
              id="respuesta"
              className="textarea"
              rows={2}
              placeholder="Escribe tu respuesta"
              aria-describedby="respuesta-help"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p id="respuesta-help" className="meta flush visually-hidden">
              El mensaje se envía con el botón Enviar.
            </p>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending !== null || draft.trim().length === 0}
            >
              {pending === "send" ? "Enviando…" : "Enviar"}
            </button>
          </form>
        ) : (
          <p className="muted flush">
            Toma la conversación para responder. El asistente no responderá mientras tanto.
          </p>
        )}
      </div>
    </section>
  );
}
