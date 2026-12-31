"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import { ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/api";
import { formatNumber, intentLabel } from "@/lib/format";
import {
  PREVIEW_EXAMPLES,
  PREVIEW_SCENARIOS,
  PREVIEW_TEXT_MAX,
  answerTypeLabel,
  languageLabel,
  previewLeadFieldLabel,
  previewSafetyRuleLabel,
  previewScenarioText,
  trimPreviewHistory,
} from "@/lib/preview";
import type { Translator } from "@/lib/i18n";
import { usePreviewSettings } from "./use-preview-settings";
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
  locale,
  variant = "legacy",
}: {
  response: PreviewResponse;
  t: Translator;
  locale: "es" | "en";
  variant?: "legacy" | "acme";
}) {
  const acme = variant === "acme";
  const safetyRuleLabel = previewSafetyRuleLabel(response.safetyRule, locale);
  const handoffReasonLabel = safetyRuleLabel ?? response.handoffReason;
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
        response.lead.time
          ? t("preview.lead.time", { value: response.lead.time })
          : null,
        response.lead.partySize !== null
          ? t("preview.lead.partySize", { value: response.lead.partySize })
          : null,
        response.lead.area
          ? t("preview.lead.area", { value: response.lead.area })
          : null,
        response.lead.notes
          ? t("preview.lead.notes", { value: response.lead.notes })
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const missingText = response.missingFields
    .map((field) => previewLeadFieldLabel(field, t))
    .join(", ");

  const badge = (content: string) =>
    acme ? <Badge>{content}</Badge> : <span className="badge">{content}</span>;

  return (
    <div className={acme ? "mt-2 flex w-full max-w-full flex-col gap-2" : "preview-meta"}>
      <div
        className={
          acme
            ? "flex flex-wrap justify-end gap-1"
            : "row preview-badges"
        }
      >
        {response.language ? badge(languageLabel(response.language, t)) : null}
        {response.intent ? badge(intentLabel(response.intent, t)) : null}
        {response.answerType
          ? badge(answerTypeLabel(response.answerType, t))
          : null}
        {badge(
          response.wouldHandoff
            ? t("preview.meta.handoffYes")
            : t("preview.meta.handoffNo"),
        )}
        {response.tier === 0 ? badge(t("preview.meta.quickReply")) : null}
        {safetyRuleLabel
          ? badge(t("preview.meta.safetyRule", { rule: safetyRuleLabel }))
          : null}
      </div>

      {response.sources.length > 0 ? (
        <div className={acme ? "text-xs" : "preview-sources"}>
          <p className={acme ? "text-muted-foreground" : "meta flush"}>
            {t("preview.meta.sources")}
          </p>
          <ul
            className={
              acme
                ? "mt-1 flex list-disc flex-col gap-1 pl-4"
                : undefined
            }
          >
            {response.sources.map((source) => (
              <li key={source.id} className={acme ? "break-words" : undefined}>
                <span>{source.question}</span>{" "}
                {acme ? (
                  <Badge
                    variant={source.status === "draft" ? "warningSoft" : "successSoft"}
                    className="rounded-md"
                  >
                    {source.status === "draft"
                      ? t("knowledge.status.draft")
                      : t("knowledge.status.published")}
                  </Badge>
                ) : (
                  <span className={`badge badge-${source.status}`}>
                    {source.status === "draft"
                      ? t("knowledge.status.draft")
                      : t("knowledge.status.published")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {response.lead || response.missingFields.length > 0 ? (
        <div
          className={
            acme
              ? "flex flex-col gap-1 border-t border-border pt-2 text-xs"
              : "preview-lead"
          }
        >
          <p className={acme ? "text-muted-foreground" : "meta flush"}>
            {t("preview.meta.leadDetected")}
          </p>
          {leadText ? <p>{leadText}</p> : null}
          {missingText ? (
            <p className={acme ? "text-muted-foreground" : "meta flush"}>
              {t("preview.meta.missing", { fields: missingText })}
            </p>
          ) : null}
        </div>
      ) : null}

      {handoffReasonLabel ? (
        <p className={acme ? "text-xs text-muted-foreground" : "meta flush"}>
          {t("preview.meta.handoffReason", { reason: handoffReasonLabel })}
        </p>
      ) : null}
    </div>
  );
}

export function PreviewTab({
  embedded = false,
  hideSubtitle = false,
  onPreviewSuccess,
  variant = "legacy",
  assistantHref,
}: {
  embedded?: boolean;
  hideSubtitle?: boolean;
  onPreviewSuccess?: () => void;
  variant?: "legacy" | "acme";
  assistantHref?: string;
} = {}) {
  const { locale, t } = useI18n();
  const { pack, settings } = usePreviewSettings();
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

  const preflightStatus: {
    source: "draft" | "published" | "none";
    version: number | null;
  } | null = context
    ? { source: context.configSource, version: context.configVersion }
    : settings
      ? settings.draft
        ? { source: "draft", version: settings.draftVersion }
        : settings.published
          ? { source: "published", version: settings.publishedVersion }
          : { source: "none", version: null }
      : null;

  const statusLabel =
    preflightStatus?.source === "draft"
      ? preflightStatus.version
        ? t("preview.config.draftVersion", { version: preflightStatus.version })
        : t("preview.config.draft")
      : preflightStatus?.source === "published"
        ? t("preview.config.published")
        : t("preview.config.unknown");

  const assistantEditLink = assistantHref ? (
    <Link
      href={assistantHref}
      className={variant === "acme" ? "text-xs font-medium text-primary underline underline-offset-2" : "btn-link"}
    >
      {t("preview.config.editInAssistant")}
    </Link>
  ) : null;

  if (variant === "acme") {
    return (
      <div className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {embedded ? null : (
              <h2 className="text-base font-semibold">{t("preview.title")}</h2>
            )}
            {hideSubtitle ? null : (
              <p className="text-xs text-muted-foreground">
                {t("preview.subtitle")}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetConversation}
            disabled={pending || (entries.length === 0 && error === null)}
          >
            {t("preview.newConversation")}
          </Button>
        </div>

        <div
          className="flex flex-wrap items-center gap-2"
          aria-live="polite"
        >
          {preflightStatus && preflightStatus.source !== "none" ? (
            <>
              <Badge
                variant={
                  preflightStatus.source === "draft" ? "warningSoft" : "successSoft"
                }
                className="rounded-md"
              >
                {statusLabel}
              </Badge>
              {context ? (
                <span className="text-xs text-muted-foreground">
                  {t("preview.config.knowledge", {
                    published: formatNumber(context.knowledgePublished, locale),
                    draft: formatNumber(context.knowledgeDraft, locale),
                  })}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t("preview.config.knowledgeAfterFirst")}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t("preview.config.unknown")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">
            {t("preview.config.hint")}
          </p>
          {assistantEditLink}
        </div>
        {context && context.knowledgeDraft > 0 ? (
          <Alert variant="warning">
            <AlertDescription className="text-sm text-foreground">
              {t("preview.config.draftNotice")}
            </AlertDescription>
          </Alert>
        ) : null}

        {entries.length === 0 ? (
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-muted/40 p-4">
            <p className="text-sm text-muted-foreground">{t("preview.empty")}</p>
            <div className="flex flex-wrap gap-2">
              {PREVIEW_EXAMPLES.map((example) => {
                const text = t(example.key);
                return (
                  <Button
                    key={example.key}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fillExample(text)}
                    disabled={pending}
                  >
                    {text}
                  </Button>
                );
              })}
            </div>
            {(["general", "safety"] as const).map((group) => (
              <div key={group} className="grid gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t(
                    group === "general"
                      ? "preview.scenarios.generalTitle"
                      : "preview.scenarios.safetyTitle",
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {PREVIEW_SCENARIOS.filter((scenario) => scenario.group === group).map(
                    (scenario) => {
                      const text = previewScenarioText(
                        scenario.key,
                        pack,
                        locale,
                        t,
                      );
                      return (
                        <Button
                          key={scenario.key}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-auto whitespace-normal text-left"
                          onClick={() => fillExample(text)}
                          disabled={pending}
                        >
                          {text}
                        </Button>
                      );
                    },
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            ref={threadRef}
            className="flex max-h-[520px] flex-col gap-3 overflow-y-auto py-2"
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
                    className="flex max-w-[92%] flex-col items-end gap-1 self-end"
                    data-preview-role="user"
                  >
                    <div className="break-words rounded-xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                      {entry.content}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {t("preview.caption.you")}
                    </span>
                  </div>
                );
              }
              if (entry.role === "assistant") {
                return (
                  <div
                    key={entry.id}
                    className="flex w-full max-w-[92%] flex-col items-start gap-1 self-start"
                    data-preview-role="assistant"
                  >
                    <div className="flex w-full min-w-0 flex-col gap-1 rounded-xl rounded-bl-sm border border-border bg-card px-3 py-2 text-sm text-card-foreground shadow-sm">
                      <div className="break-words">{entry.content}</div>
                      <span className="text-xs text-muted-foreground">
                        {t("preview.caption.assistant")}
                      </span>
                      {entry.response ? (
                        <ResponseMeta
                          response={entry.response}
                          t={t}
                          locale={locale}
                          variant="acme"
                        />
                      ) : null}
                    </div>
                  </div>
                );
              }
              return (
                <div
                  key={entry.id}
                  className="flex w-full flex-col gap-1"
                  data-preview-role="notice"
                >
                  <Alert variant="warning">
                    <AlertDescription className="text-sm text-foreground">
                      {skipNoticeText(entry.skipReason, t)}
                    </AlertDescription>
                    <Link
                      href="/assistant?tab=personalidad"
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                        className: "mt-2 w-fit",
                      })}
                    >
                      {t("preview.goToAssistant")}
                    </Link>
                  </Alert>
                </div>
              );
            })}
            <div ref={threadEndRef} aria-hidden="true" />
          </div>
        )}

        {pending ? (
          <div
            role="status"
            aria-busy="true"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner aria-hidden="true" className="size-4" />
            <span>{t("preview.loading")}</span>
          </div>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <AlertDescription className="text-sm text-foreground">
              {error}
            </AlertDescription>
            {lastAttempt && !pending ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 w-fit"
                onClick={retry}
              >
                {t("common.retry")}
              </Button>
            ) : null}
          </Alert>
        ) : null}

        <div className="grid gap-1.5">
          <label
            className="text-sm font-medium leading-none"
            htmlFor="preview-question"
          >
            {t("preview.form.label")}
          </label>
          <Textarea
            id="preview-question"
            ref={textareaRef}
            className="min-h-[72px]"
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              id="preview-question-help"
              className="text-xs text-muted-foreground"
            >
              {t("preview.form.help")}
            </p>
            <span className="text-xs text-muted-foreground">
              {composer.length}/{PREVIEW_TEXT_MAX}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={submit}
            disabled={pending || composer.trim().length === 0}
          >
            {pending ? t("preview.form.sending") : t("preview.form.send")}
          </Button>
        </div>
      </div>
    );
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
        {preflightStatus && preflightStatus.source !== "none" ? (
          <>
            <span
              className={`badge ${
                preflightStatus.source === "draft" ? "badge-draft" : "badge-published"
              }`}
            >
              {statusLabel}
            </span>
            {context ? (
              <span className="meta">
                {t("preview.config.knowledge", {
                  published: formatNumber(context.knowledgePublished, locale),
                  draft: formatNumber(context.knowledgeDraft, locale),
                })}
              </span>
            ) : (
              <span className="meta">{t("preview.config.knowledgeAfterFirst")}</span>
            )}
          </>
        ) : (
          <span className="meta">{t("preview.config.unknown")}</span>
        )}
      </div>
      <div className="row-between">
        <p className="meta flush">{t("preview.config.hint")}</p>
        {assistantEditLink}
      </div>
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
          {(["general", "safety"] as const).map((group) => (
            <div key={group} className="stack">
              <p className="meta flush">
                {t(
                  group === "general"
                    ? "preview.scenarios.generalTitle"
                    : "preview.scenarios.safetyTitle",
                )}
              </p>
              <div className="row preview-examples">
                {PREVIEW_SCENARIOS.filter((scenario) => scenario.group === group).map(
                  (scenario) => {
                    const text = previewScenarioText(
                      scenario.key,
                      pack,
                      locale,
                      t,
                    );
                    return (
                      <button
                        key={scenario.key}
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => fillExample(text)}
                        disabled={pending}
                      >
                        {text}
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          ))}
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
                  {entry.response ? <ResponseMeta response={entry.response} t={t} locale={locale} /> : null}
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
                    href="/assistant?tab=personalidad"
                    className="btn btn-secondary mt-8"
                  >
                    {t("preview.goToAssistant")}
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
