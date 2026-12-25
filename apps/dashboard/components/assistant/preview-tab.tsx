"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import { ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatNumber, intentLabel } from "@/lib/format";
import {
  PREVIEW_EXAMPLES,
  PREVIEW_TEXT_MAX,
  answerTypeLabel,
  languageLabel,
  previewLeadFieldLabel,
  trimPreviewHistory,
} from "@/lib/preview";
import type { Translator } from "@/lib/i18n";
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

function previewErrorMessage(cause: unknown, t: Translator): string {
  if (cause instanceof ApiError) {
    if (cause.status === 429) return t("preview.error.rateLimit");
    if (cause.status === 409) return t("preview.error.config");
    if (cause.status === 422) return t("preview.error.validation");
    if (cause.status >= 500) return t("preview.error.server");
  }
  return t("preview.error.connect");
}

function skipNoticeText(reason: PreviewSkipReason | undefined, t: Translator): string {
  if (reason === "assistant_disabled") return t("preview.skip.assistantDisabled");
  if (reason === "auto_reply_disabled") return t("preview.skip.autoReplyDisabled");
  return t("preview.skip.default");
}

function ResponseMeta({
  response,
  t,
}: {
  response: PreviewResponse;
  t: Translator;
}) {
  const leadText = response.lead
    ? [
        response.lead.name
          ? t("preview.lead.name", { value: response.lead.name })
          : null,
        response.lead.service
          ? t("preview.lead.service", { value: response.lead.service })
          : null,
        response.lead.date
          ? t("preview.lead.date", { value: response.lead.date })
          : null,
        response.lead.partySize !== null
          ? t("preview.lead.partySize", { value: response.lead.partySize })
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const missingText = response.missingFields
    .map((field) => previewLeadFieldLabel(field, t))
    .join(", ");

  return (
    <div className="preview-meta">
      <div className="row preview-badges">
        {response.language ? (
          <span className="badge">{languageLabel(response.language, t)}</span>
        ) : null}
        {response.intent ? (
          <span className="badge">{intentLabel(response.intent, t)}</span>
        ) : null}
        {response.answerType ? (
          <span className="badge">{answerTypeLabel(response.answerType, t)}</span>
        ) : null}
        <span className="badge">
          {response.wouldHandoff
            ? t("preview.meta.handoffYes")
            : t("preview.meta.handoffNo")}
        </span>
        {response.tier === 0 ? (
          <span className="badge">{t("preview.meta.quickReply")}</span>
        ) : null}
      </div>

      {response.sources.length > 0 ? (
        <div className="preview-sources">
          <p className="meta flush">{t("preview.meta.sources")}</p>
          <ul>
            {response.sources.map((source) => (
              <li key={source.id}>
                <span>{source.question}</span>{" "}
                <span className={`badge badge-${source.status}`}>
                  {source.status === "draft"
                    ? t("knowledge.status.draft")
                    : t("knowledge.status.published")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {response.lead || response.missingFields.length > 0 ? (
        <div className="preview-lead">
          <p className="meta flush">{t("preview.meta.leadDetected")}</p>
          {leadText ? <p className="flush">{leadText}</p> : null}
          {missingText ? (
            <p className="meta flush">
              {t("preview.meta.missing", { fields: missingText })}
            </p>
          ) : null}
        </div>
      ) : null}

      {response.handoffReason ? (
        <p className="meta flush">
          {t("preview.meta.handoffReason", { reason: response.handoffReason })}
        </p>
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
  const { locale, t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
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
      setError(previewErrorMessage(cause, tRef.current));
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
            <h2 className="section-title flush">{t("preview.title")}</h2>
          )}
          <p className="meta flush">{t("preview.subtitle")}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={resetConversation}
          disabled={pending || (entries.length === 0 && error === null)}
        >
          {t("preview.newConversation")}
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
                ? context.configVersion
                  ? t("preview.config.draftVersion", { version: context.configVersion })
                  : t("preview.config.draft")
                : t("preview.config.published")}
            </span>
            <span className="meta">
              {t("preview.config.knowledge", {
                published: formatNumber(context.knowledgePublished, locale),
                draft: formatNumber(context.knowledgeDraft, locale),
              })}
            </span>
          </>
        ) : (
          <span className="meta">{t("preview.config.unknown")}</span>
        )}
      </div>
      <p className="meta flush">{t("preview.config.hint")}</p>
      {context && context.knowledgeDraft > 0 ? (
        <InlineNotice tone="warning">{t("preview.config.draftNotice")}</InlineNotice>
      ) : null}

      {entries.length === 0 ? (
        <div className="preview-empty">
          <p className="muted flush">{t("preview.empty")}</p>
          <div className="row preview-examples">
            {PREVIEW_EXAMPLES.map((example) => {
              const text = t(example.key);
              return (
                <button
                  key={example.key}
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fillExample(text)}
                  disabled={pending}
                >
                  {text}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          ref={threadRef}
          className="thread preview-thread"
          role="log"
          aria-label={t("preview.aria.thread")}
          aria-live="polite"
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
                  <span className="caption">{t("preview.caption.you")}</span>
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
                  <span className="caption">{t("preview.caption.assistant")}</span>
                  {entry.response ? <ResponseMeta response={entry.response} t={t} /> : null}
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
                  <p className="flush">{skipNoticeText(entry.skipReason, t)}</p>
                  <Link
                    href="/asistente?tab=configuracion"
                    className="btn btn-secondary mt-8"
                  >
                    {t("preview.goToSettings")}
                  </Link>
                </div>
              </div>
            );
          })}
          <div ref={threadEndRef} aria-hidden="true" />
        </div>
      )}

      {pending ? <LoadingState label={t("preview.loading")} /> : null}

      {error ? (
        <ErrorState message={error} onRetry={lastAttempt && !pending ? retry : undefined} />
      ) : null}

      <div className="field preview-composer">
        <label className="label" htmlFor="preview-question">
          {t("preview.form.label")}
        </label>
        <textarea
          id="preview-question"
          ref={textareaRef}
          className="textarea"
          rows={2}
          value={composer}
          maxLength={PREVIEW_TEXT_MAX}
          placeholder={t("preview.form.placeholder")}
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
            {t("preview.form.help")}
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
          {pending ? t("preview.form.sending") : t("preview.form.send")}
        </button>
      </div>
    </div>
  );
}
