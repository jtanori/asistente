"use client";

import { useState, type FormEvent } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatTime, OWNER_DOT_CLASS, ownerLabel } from "@/lib/format";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { ConversationDetail, MessageItem } from "@/lib/types";

const SENDER_KEYS: Record<string, MessageKey> = {
  customer: "thread.sender.customer",
  assistant: "thread.sender.assistant",
  staff: "thread.sender.staff",
};

function captionFor(
  message: MessageItem,
  timeZone: string,
  locale: string,
  t: Translator,
): string {
  const senderKey = SENDER_KEYS[message.sender];
  const sender = senderKey ? t(senderKey) : message.sender;
  return `${sender} · ${formatTime(message.createdAt, timeZone, locale)}`;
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
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<"takeover" | "send" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (error) {
    return (
      <section className="inbox-thread-panel" aria-label={t("thread.aria")}>
        <button type="button" className="btn-link mobile-back" onClick={onBack}>
          {t("thread.back")}
        </button>
        <ErrorState message={error} onRetry={onRetry} />
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="inbox-thread-panel" aria-label={t("thread.aria")}>
        <button type="button" className="btn-link mobile-back" onClick={onBack}>
          {t("thread.back")}
        </button>
        {loading ? (
          <LoadingState label={t("thread.loading")} />
        ) : (
          <EmptyState description={t("thread.empty")} />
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
        owned ? t("thread.notice.released") : t("thread.notice.takenOver"),
      );
    } catch (cause) {
      const fallback = t("thread.error.ownership");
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
      setNotice(t("thread.notice.sent"));
    } catch (cause) {
      const fallback = t("thread.error.send");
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
    <section className="inbox-thread-panel" aria-label={t("thread.aria")}>
      <div className="thread-header">
        <div className="thread-heading">
          <button type="button" className="btn-link mobile-back" onClick={onBack}>
            {t("thread.back")}
          </button>
          <h2 className="page-title thread-title">
            {conversation.contactName ?? t("common.noName")}
          </h2>
          <div className="row mt-8">
            <span className="status">
              <span
                className={OWNER_DOT_CLASS[conversation.owner] ?? "dot"}
                aria-hidden="true"
              />
              {ownerLabel(conversation.owner, t)}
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
            {t("thread.context")}
          </button>
          <button
            type="button"
            className={`btn ${owned ? "btn-secondary" : "btn-primary"}`}
            onClick={toggleOwnership}
            disabled={pending !== null}
          >
            {pending === "takeover"
              ? t("common.loading")
              : owned
                ? t("thread.returnToAssistant")
                : t("thread.takeOver")}
          </button>
        </div>
      </div>

      {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      <div
        className="thread"
        role="log"
        aria-label={t("thread.logAria")}
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.length === 0 ? (
          <p className="empty">{t("thread.emptyMessages")}</p>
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
                  {captionFor(message, tenantTimezone, locale, t)}
                  {failed ? <span className="text-destructive">{t("thread.notDelivered")}</span> : null}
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
              {t("thread.messageLabel")}
            </label>
            <textarea
              id="respuesta"
              className="textarea"
              rows={2}
              placeholder={t("thread.placeholder")}
              aria-describedby="respuesta-help"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p id="respuesta-help" className="meta flush visually-hidden">
              {t("thread.help")}
            </p>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending !== null || draft.trim().length === 0}
            >
              {pending === "send" ? t("thread.sending") : t("thread.send")}
            </button>
          </form>
        ) : (
          <p className="muted flush">{t("thread.takeToReply")}</p>
        )}
      </div>
    </section>
  );
}
