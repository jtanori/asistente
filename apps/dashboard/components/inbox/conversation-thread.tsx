"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatTime, OWNER_DOT_CLASS, ownerLabel } from "@/lib/format";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { ConversationDetail, MessageItem } from "@/lib/types";
import { InboxEmpty, InboxErrorState, InboxLoading } from "./inbox-state";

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
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [detail?.conversation.id, detail?.messages.length]);

  if (error) {
    return (
      <section
        className="flex h-full min-h-0 flex-col gap-4 p-4 md:p-6"
        aria-label={t("thread.aria")}
      >
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto w-fit p-0 md:hidden"
          onClick={onBack}
        >
          {t("thread.back")}
        </Button>
        <InboxErrorState message={error} onRetry={onRetry} />
      </section>
    );
  }

  if (!detail) {
    return (
      <section
        className="flex h-full min-h-0 flex-col gap-4 p-4 md:p-6"
        aria-label={t("thread.aria")}
      >
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto w-fit p-0 md:hidden"
          onClick={onBack}
        >
          {t("thread.back")}
        </Button>
        {loading ? (
          <InboxLoading label={t("thread.loading")} />
        ) : (
          <InboxEmpty description={t("thread.empty")} />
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
    <section
      className="flex h-full min-h-0 flex-col gap-4 p-4 md:p-6"
      aria-label={t("thread.aria")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto w-fit p-0 md:hidden"
            onClick={onBack}
          >
            {t("thread.back")}
          </Button>
          <h2 className="break-words text-lg font-semibold">
            {conversation.contactName ?? t("common.noName")}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={
                  OWNER_DOT_CLASS[conversation.owner] ??
                  "size-2 shrink-0 rounded-full bg-muted-foreground"
                }
                aria-hidden="true"
              />
              {ownerLabel(conversation.owner, t)}
            </span>
            <span>{conversation.phone}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-context-toggle
            onClick={onOpenContext}
          >
            {t("thread.context")}
          </Button>
          <Button
            type="button"
            variant={owned ? "secondary" : "default"}
            size="sm"
            onClick={toggleOwnership}
            disabled={pending !== null}
            loading={pending === "takeover"}
          >
            {pending === "takeover"
              ? t("common.loading")
              : owned
                ? t("thread.returnToAssistant")
                : t("thread.takeOver")}
          </Button>
        </div>
      </div>

      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert variant="success">
          <AlertDescription className="text-foreground">
            {notice}
          </AlertDescription>
        </Alert>
      ) : null}

      <div
        ref={logRef}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto"
        role="log"
        aria-label={t("thread.logAria")}
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("thread.emptyMessages")}
          </p>
        ) : (
          messages.map((message) => {
            const customer = message.sender === "customer";
            const assistant = message.sender === "assistant";
            const failed = message.status === "failed";
            return (
              <article
                key={message.id}
                data-sender={message.sender}
                className={`message flex max-w-[92%] flex-col md:max-w-[78%] ${
                  customer
                    ? "message-customer items-start self-start"
                    : assistant
                      ? "message-assistant items-end self-end"
                      : "message-staff items-end self-end"
                }`}
              >
                <div
                  className={`bubble whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-sm ${
                    customer
                      ? "border border-border-strong bg-card text-foreground"
                      : assistant
                        ? "border border-brand-soft-border bg-brand-soft text-foreground"
                        : "border border-border bg-card text-card-foreground"
                  }`}
                >
                  {assistant ? <span aria-hidden="true">✦ </span> : null}
                  {message.body}
                </div>
                <div className="caption mt-1 text-xs text-muted-foreground">
                  {captionFor(message, tenantTimezone, locale, t)}
                  {failed ? (
                    <span className="text-destructive">
                      {t("thread.notDelivered")}
                    </span>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="border-t border-border pt-3">
        {owned ? (
          <form
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={send}
          >
            <div className="grid min-w-0 flex-1 gap-1">
              <Label htmlFor="respuesta" className="sr-only">
                {t("thread.messageLabel")}
              </Label>
              <Textarea
                id="respuesta"
                rows={2}
                className="min-h-10"
                placeholder={t("thread.placeholder")}
                aria-describedby="respuesta-help"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              <p id="respuesta-help" className="sr-only">
                {t("thread.help")}
              </p>
            </div>
            <Button
              type="submit"
              disabled={pending !== null || draft.trim().length === 0}
              loading={pending === "send"}
            >
              {pending === "send" ? t("thread.sending") : t("thread.send")}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("thread.takeToReply")}
          </p>
        )}
      </div>
    </section>
  );
}
