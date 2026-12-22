"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, messageFromBody } from "@/lib/api";
import { formatTime, OWNER_DOT_CLASS, OWNER_LABELS } from "@/lib/format";
import type { ConversationDetail, MessageItem } from "@/lib/types";

const SENDER_LABELS: Record<string, string> = {
  customer: "Cliente",
  assistant: "Asistente",
  staff: "Tú",
};

function captionFor(message: MessageItem): string {
  return `${SENDER_LABELS[message.sender] ?? message.sender} · ${formatTime(message.createdAt)}`;
}

export default function ConversationPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [data, setData] = useState<ConversationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);

  const load = useCallback(() => {
    api<ConversationDetail>(`conversations/${id}`)
      .then((value) => {
        setData(value);
        setError(null);
      })
      .catch((cause: unknown) =>
        setError(messageFromBody(cause, "No se pudo cargar la conversación.")),
      );
  }, [id]);

  useEffect(() => {
    load();

    // L1: stop polling while the tab is hidden, resume when it comes back.
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) timer = setInterval(load, 5000);
    };
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") stop();
      else start();
    };

    document.addEventListener("visibilitychange", onVisibility);
    if (document.visibilityState !== "hidden") start();

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [load]);

  async function toggleOwnership() {
    setPending(true);
    setActionError(null);
    try {
      await api(`conversations/${id}/${data?.conversation.owner === "human_owned" ? "release" : "takeover"}`, {
        method: "POST",
      });
      load();
    } catch (cause) {
      setActionError(messageFromBody(cause, "No se pudo cambiar el estado."));
    } finally {
      setPending(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setPending(true);
    setActionError(null);
    try {
      await api(`conversations/${id}/messages`, { method: "POST", body: { text } });
      setDraft("");
      load();
    } catch (cause) {
      setActionError(messageFromBody(cause, "No se pudo enviar el mensaje."));
    } finally {
      setPending(false);
    }
  }

  if (error) {
    return (
      <div className="stack">
        <Link href="/conversations">Volver a conversaciones</Link>
        <div className="error-box" role="alert">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return <p className="loading">Cargando…</p>;
  }

  const { conversation, messages } = data;
  const owned = conversation.owner === "human_owned";

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <Link href="/conversations">Conversaciones</Link>
          <h1 className="page-title mt-4">
            {conversation.contactName ?? "Sin nombre"}
          </h1>
          <div className="row mt-8">
            <span className="status">
              <span className={OWNER_DOT_CLASS[conversation.owner] ?? "dot"} aria-hidden="true" />
              {OWNER_LABELS[conversation.owner] ?? conversation.owner}
            </span>
            <span className="meta">{conversation.phone}</span>
          </div>
        </div>

        <button
          type="button"
          className={`btn ${owned ? "btn-secondary" : "btn-primary"}`}
          onClick={toggleOwnership}
          disabled={pending}
        >
          {pending ? "Cargando…" : owned ? "Devolver al asistente" : "Tomar conversación"}
        </button>
      </div>

      {actionError ? (
        <p className="error-text" role="alert">
          {actionError}
        </p>
      ) : null}

      <hr className="hairline flush" />

      <section>
        <div className="thread" aria-live="polite">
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
                    {captionFor(message)}
                    {failed ? <span className="text-danger"> · No se entregó</span> : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      <hr className="hairline flush" />

      <section>
        <h2 className="section-title">Responder</h2>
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
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending || draft.trim().length === 0}
            >
              {pending ? "Cargando…" : "Enviar"}
            </button>
          </form>
        ) : (
          <p className="muted flush">
            Toma la conversación para responder. El asistente no responderá mientras tanto.
          </p>
        )}
      </section>
    </div>
  );
}
