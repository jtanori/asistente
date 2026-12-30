"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import { PageLayout } from "@/components/acme/page";
import { formatDateTime, formatNumber } from "@/lib/format";
import {
  clearKnowledgeDraft,
  clearKnowledgeDraftIfMatches,
  readKnowledgeDraft,
  writeKnowledgeDraft,
} from "@/lib/knowledge-draft";
import {
  filterKnowledgeItems,
  type KnowledgeLocaleFilter,
  type KnowledgeStatusFilter,
} from "@/lib/knowledge-filters";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { EmptyState, ErrorState, FormErrorSummary, InlineNotice, LoadingState } from "@/components/ui";
import {
  useUnsavedChanges,
  useUnsavedChangesGuard,
} from "@/components/unsaved-changes-provider";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { ApiIssue, KnowledgeGap, KnowledgeItem } from "@/lib/types";
import { KnowledgeInformation } from "./knowledge-information";
import { KnowledgePairEditor } from "./knowledge-pair-editor";

type FormState = import("@/lib/knowledge-draft").KnowledgeDraft;

const EMPTY_FORM: FormState = {
  id: null,
  category: "",
  locale: "es",
  question: "",
  answer: "",
  updatedAt: null,
};

const DAYS_OPTIONS: ReadonlyArray<{ value: string; label: MessageKey }> = [
  { value: "7", label: "knowledge.days.7" },
  { value: "30", label: "knowledge.days.30" },
  { value: "90", label: "knowledge.days.90" },
];

type KnowledgeView = "questions" | "translations" | "information" | "gaps";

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

function statusLabel(status: string, t: Translator): string {
  if (status === "draft") return t("knowledge.status.draft");
  if (status === "archived") return t("knowledge.status.archived");
  return t("knowledge.status.published");
}

export function KnowledgeScreen() {
  const { locale, t } = useI18n();
  const { user, tenantTimezone } = useAppShell();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [activeView, setActiveView] = useState<KnowledgeView>("questions");
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [archivedItems, setArchivedItems] = useState<KnowledgeItem[] | null>(null);
  const [archivedLoading, setArchivedLoading] = useState(false);
  const [archivedError, setArchivedError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<KnowledgeStatusFilter>("active");
  const [localeFilter, setLocaleFilter] = useState<KnowledgeLocaleFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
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
  const archivedSeq = useRef(0);
  const gapsSeq = useRef(0);
  const publishingRef = useRef<string | null>(null);
  const restoringRef = useRef<string | null>(null);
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
                setNotice(tRef.current("knowledge.draftRestored"));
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
          const fallback = tRef.current("knowledge.loadError");
          setError(
            cause instanceof ApiError && cause.status >= 500
              ? fallback
              : messageFromBody(cause, fallback),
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

  const loadArchivedItems = useCallback(() => {
    const seq = ++archivedSeq.current;
    setArchivedLoading(true);
    setArchivedError(null);
    api<{ items: KnowledgeItem[] }>("knowledge?status=archived")
      .then((data) => {
        if (seq !== archivedSeq.current) return;
        setArchivedItems(data.items);
      })
      .catch((cause: unknown) => {
        if (seq !== archivedSeq.current) return;
        setArchivedError(
          messageFromBody(cause, tRef.current("knowledge.archivedLoadError")),
        );
      })
      .finally(() => {
        if (seq === archivedSeq.current) setArchivedLoading(false);
      });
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
        setGapsError(messageFromBody(cause, tRef.current("knowledge.gapsLoadError")));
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

  function changeView(next: KnowledgeView) {
    if (next === activeView) return;
    if (
      (activeView === "information" || activeView === "translations") &&
      next !== activeView
    ) {
      confirmDiscard(() => setActiveView(next));
      return;
    }
    setActiveView(next);
  }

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
        setNotice(t("knowledge.notice.updated"));
      } else {
        await api("knowledge", { method: "POST", body: payload });
        clearKnowledgeDraftIfMatches(
          submittedTenant ?? undefined,
          submittedUser ?? undefined,
          submittedForm,
        );
        if (!mountedRef.current) return;
        setNotice(t("knowledge.notice.saved"));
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
            setError(t("knowledge.conflict.fetchError"));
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
            setError(t("knowledge.conflict.timeout"));
          } else {
            setError(t("knowledge.conflict.changed"));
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
        setError(messageFromBody(cause, t("knowledge.saveError")));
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
      setNotice(t("knowledge.notice.archived"));
      setArchivedItems(null);
      loadItems();
    } catch (cause) {
      if (!mountedRef.current) return;
      setError(messageFromBody(cause, t("knowledge.archiveError")));
    }
  }

  async function restore(item: KnowledgeItem) {
    if (restoringRef.current !== null || publishingRef.current !== null) return;
    restoringRef.current = item.id;
    setRestoringId(item.id);
    clearFeedback();
    try {
      if (!(await verifySessionBeforeWrite())) return;
      await api(`knowledge/${item.id}`, {
        method: "PATCH",
        body: { status: "draft", expectedUpdatedAt: item.updatedAt },
      });
      if (!mountedRef.current) return;
      setNotice(t("knowledge.notice.restored"));
      loadArchivedItems();
      loadItems();
    } catch (cause) {
      if (!mountedRef.current) return;
      setError(messageFromBody(cause, t("knowledge.restoreError")));
    } finally {
      if (restoringRef.current === item.id) restoringRef.current = null;
      if (mountedRef.current) setRestoringId(null);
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
      setNotice(t("knowledge.notice.published"));
      loadItems();
    } catch (cause) {
      if (!mountedRef.current) return;
      setError(messageFromBody(cause, t("knowledge.publishError")));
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
      setActiveView("questions");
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
    setNotice(t("knowledge.notice.revisionAdopted"));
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
    setNotice(t("knowledge.notice.versionLoaded"));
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
    return <LoadingState label={t("knowledge.loading")} variant="block" />;
  }

  const issueFor = (path: string) => issues.find((issue) => issue.path === path)?.message;
  const activeConflict =
    conflict && conflict.identity === draftIdentity && form.id === conflict.itemId
      ? conflict
      : null;
  const archivedMode = statusFilter === "archived";
  const sourceItems = archivedMode ? archivedItems : items;
  const filteredItems = sourceItems
    ? filterKnowledgeItems(sourceItems, {
        statusFilter,
        localeFilter,
        categoryFilter,
        query: searchQuery,
      })
    : null;
  const categories = Array.from(
    new Set((sourceItems ?? []).map((item) => item.category)),
  ).sort((left, right) => left.localeCompare(right));
  const filtersDirty =
    statusFilter !== "active" ||
    localeFilter !== "all" ||
    categoryFilter !== "all" ||
    searchQuery.trim() !== "";

  function resetFilters() {
    setStatusFilter("active");
    setLocaleFilter("all");
    setCategoryFilter("all");
    setSearchQuery("");
  }

  function itemActions(item: KnowledgeItem, archived = false) {
    if (archived) {
      return (
        <span className="row row-tight action-row">
          <button
            type="button"
            className="btn-link"
            disabled={pending || restoringId !== null}
            onClick={() => void restore(item)}
          >
            {restoringId === item.id ? t("knowledge.restoring") : t("knowledge.restore")}
          </button>
        </span>
      );
    }
    return (
      <span className="row row-tight action-row">
        {item.status === "draft" ? (
          <button
            type="button"
            className="btn-link"
            disabled={publishingId !== null || pending || form.id === item.id}
            onClick={() => publish(item)}
          >
            {publishingId === item.id ? t("knowledge.publishing") : t("knowledge.publish")}
          </button>
        ) : null}
        <button
          type="button"
          className="btn-link"
          disabled={pending || publishingId !== null}
          onClick={() => edit(item)}
        >
          {t("knowledge.edit")}
        </button>
        <button
          type="button"
          className="btn-link"
          disabled={pending || publishingId !== null}
          onClick={() => archive(item)}
        >
          {t("knowledge.archive")}
        </button>
      </span>
    );
  }

  return (
    <PageLayout
      title={t("knowledge.title")}
      description={t("knowledge.publishedOnly")}
      contentClassName="gap-4"
    >
      <div className="assistant-page knowledge-page">
      <div
        className="assistant-tabs knowledge-tabs"
        role="tablist"
        aria-label={t("knowledge.tabs.label")}
      >
        <button
          type="button"
          id="knowledge-tab-questions"
          role="tab"
          aria-selected={activeView === "questions"}
          aria-controls="knowledge-panel-questions"
          className={`assistant-tab knowledge-tab${activeView === "questions" ? " active" : ""}`}
          onClick={() => changeView("questions")}
        >
          {t("knowledge.tabs.questions")}
        </button>
        <button
          type="button"
          id="knowledge-tab-translations"
          role="tab"
          aria-selected={activeView === "translations"}
          aria-controls="knowledge-panel-translations"
          className={`assistant-tab knowledge-tab${activeView === "translations" ? " active" : ""}`}
          onClick={() => changeView("translations")}
        >
          {t("knowledge.tabs.translations")}
        </button>
        <button
          type="button"
          id="knowledge-tab-gaps"
          role="tab"
          aria-selected={activeView === "gaps"}
          aria-controls="knowledge-panel-gaps"
          className={`assistant-tab knowledge-tab${activeView === "gaps" ? " active" : ""}`}
          onClick={() => changeView("gaps")}
        >
          {t("knowledge.tabs.gaps")}
        </button>
        <button
          type="button"
          id="knowledge-tab-information"
          role="tab"
          aria-selected={activeView === "information"}
          aria-controls="knowledge-panel-information"
          className={`assistant-tab knowledge-tab${activeView === "information" ? " active" : ""}`}
          onClick={() => changeView("information")}
        >
          {t("knowledge.tabs.information")}
        </button>
      </div>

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

      {activeView === "questions" ? (
        <section
          id="knowledge-panel-questions"
          role="tabpanel"
          aria-labelledby="knowledge-tab-questions"
          className="assistant-panel"
        >
          <div className="stack">
          <section className="stack">
            <div>
              <h2 className="section-title flush">{form.id ? t("knowledge.heading.edit") : t("knowledge.heading.new")}</h2>
            </div>

            {activeConflict ? (
              <div className="error-box stack" role="alert" aria-live="assertive">
                <p className="state-title flush">{t("knowledge.conflict.title")}</p>
                <p className="state-message flush">{t("knowledge.conflict.message")}</p>
                <div className="stack">
                  <p className="meta flush">
                    {t("knowledge.conflict.version", {
                      date: formatDateTime(activeConflict.serverItem.updatedAt, tenantTimezone, locale),
                      status: statusLabel(activeConflict.serverItem.status, t),
                    })}
                  </p>
                  <p className="flush">
                    <strong>{t("knowledge.conflict.question")}</strong>{" "}
                    {activeConflict.serverItem.question}
                  </p>
                  <p className="flush">
                    <strong>{t("knowledge.conflict.answer")}</strong>{" "}
                    {activeConflict.serverItem.answer}
                  </p>
                  <p className="meta flush">
                    {t("knowledge.conflict.meta", {
                      category: activeConflict.serverItem.category,
                      locale:
                        activeConflict.serverItem.locale === "en"
                          ? t("config.locale.en")
                          : t("config.locale.es"),
                    })}
                  </p>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={pending}
                    onClick={adoptCurrentRevision}
                  >
                    {t("knowledge.conflict.adopt")}
                  </button>
                  <button
                    type="button"
                    className="btn-link"
                    disabled={pending}
                    onClick={loadServerVersion}
                  >
                    {t("knowledge.conflict.discard")}
                  </button>
                </div>
              </div>
            ) : null}

            <form onSubmit={submit} className="stack">
              <FormErrorSummary ref={errorSummaryRef} issues={issues} />

              <div className="field-row">
                <div>
                  <label className="label" htmlFor="categoria">
                    {t("knowledge.form.category")}
                  </label>
                  <input
                    id="categoria"
                    className="input"
                    value={form.category}
                    placeholder={t("knowledge.form.categoryPlaceholder")}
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
                    {t("knowledge.form.language")}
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
                    <option value="es">{t("config.locale.es")}</option>
                    <option value="en">{t("config.locale.en")}</option>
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
                  {t("knowledge.form.question")}
                </label>
                <input
                  id="pregunta"
                  ref={questionInputRef}
                  className="input"
                  value={form.question}
                  placeholder={t("knowledge.form.questionPlaceholder")}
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
                  {t("knowledge.form.answer")}
                </label>
                <textarea
                  id="respuesta"
                  className="textarea"
                  value={form.answer}
                  placeholder={t("knowledge.form.answerPlaceholder")}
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
                  {pending ? t("knowledge.form.saving") : t("knowledge.form.save")}
                </button>
                {form.id ? (
                  <button
                    type="button"
                    className="btn-link"
                    disabled={pending}
                    onClick={discardForm}
                  >
                    {t("knowledge.form.cancel")}
                  </button>
                ) : null}
              </div>
            </form>
          </section>
            <hr className="hairline flush" />
          <section className="stack">
            <h2 className="section-title flush">{t("knowledge.saved.title")}</h2>

            <div className="field-row">
              <div className="field">
                <label className="label" htmlFor="knowledge-search">
                  {t("knowledge.filters.searchLabel")}
                </label>
                <input
                  id="knowledge-search"
                  className="input"
                  type="search"
                  value={searchQuery}
                  placeholder={t("knowledge.filters.searchPlaceholder")}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="knowledge-status-filter">
                  {t("knowledge.filters.statusLabel")}
                </label>
                <select
                  id="knowledge-status-filter"
                  className="select"
                  value={statusFilter}
                  onChange={(event) => {
                    const next = event.target.value as KnowledgeStatusFilter;
                    setStatusFilter(next);
                    setCategoryFilter("all");
                    if (next === "archived" && archivedItems === null) {
                      loadArchivedItems();
                    }
                  }}
                >
                  <option value="active">{t("knowledge.filters.status.active")}</option>
                  <option value="published">{t("knowledge.filters.status.published")}</option>
                  <option value="draft">{t("knowledge.filters.status.draft")}</option>
                  <option value="archived">{t("knowledge.filters.status.archived")}</option>
                </select>
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label className="label" htmlFor="knowledge-locale-filter">
                  {t("knowledge.filters.localeLabel")}
                </label>
                <select
                  id="knowledge-locale-filter"
                  className="select"
                  value={localeFilter}
                  onChange={(event) =>
                    setLocaleFilter(event.target.value as KnowledgeLocaleFilter)
                  }
                >
                  <option value="all">{t("knowledge.filters.allLocales")}</option>
                  <option value="es">{t("config.locale.es")}</option>
                  <option value="en">{t("config.locale.en")}</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="knowledge-category-filter">
                  {t("knowledge.filters.categoryLabel")}
                </label>
                <select
                  id="knowledge-category-filter"
                  className="select"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  <option value="all">{t("knowledge.filters.allCategories")}</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="row-between">
              <p className="meta flush" aria-live="polite">
                {filteredItems
                  ? t("knowledge.filters.count", { count: filteredItems.length })
                  : ""}
              </p>
              {filtersDirty ? (
                <button
                  type="button"
                  className="btn-link"
                  onClick={resetFilters}
                >
                  {t("knowledge.filters.reset")}
                </button>
              ) : null}
            </div>

            {archivedMode && archivedLoading && !archivedItems ? (
              <LoadingState label={t("knowledge.loading")} variant="block" />
            ) : archivedMode && archivedError ? (
              <ErrorState message={archivedError} onRetry={loadArchivedItems} />
            ) : sourceItems === null ? null : sourceItems.length === 0 ? (
              <EmptyState
                description={
                  archivedMode
                    ? t("knowledge.filters.emptyArchived")
                    : t("knowledge.saved.empty")
                }
              />
            ) : filteredItems && filteredItems.length === 0 ? (
              <EmptyState description={t("knowledge.filters.emptyFiltered")} />
            ) : filteredItems ? (
              <>
                <div className="table-wrap knowledge-table">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">{t("knowledge.table.category")}</th>
                        <th scope="col">{t("knowledge.table.language")}</th>
                        <th scope="col">{t("knowledge.table.question")}</th>
                        <th scope="col">{t("knowledge.table.answer")}</th>
                        <th scope="col">{t("knowledge.table.status")}</th>
                        <th scope="col">{t("knowledge.table.actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => (
                        <tr key={item.id}>
                          <td>{item.category}</td>
                          <td className="muted">{item.locale === "en" ? t("config.locale.en") : t("config.locale.es")}</td>
                          <td>{item.question}</td>
                          <td className="muted">{item.answer}</td>
                          <td>
                            <span className={`badge badge-${item.status}`}>
                              {statusLabel(item.status, t)}
                            </span>
                          </td>
                          <td>{itemActions(item, archivedMode)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="knowledge-cards" aria-label={t("knowledge.saved.aria")}>
                  {filteredItems.map((item) => (
                    <li className="knowledge-card" key={item.id}>
                      <div className="row-between">
                        <strong>{item.question}</strong>
                        <span className={`badge badge-${item.status}`}>
                          {statusLabel(item.status, t)}
                        </span>
                      </div>
                      <p className="muted flush">{item.answer}</p>
                      <p className="meta flush">
                        {item.category} · {item.locale === "en" ? t("config.locale.en") : t("config.locale.es")}
                      </p>
                      <div className="knowledge-card-actions">{itemActions(item, archivedMode)}</div>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
          </div>
        </section>
      ) : activeView === "translations" ? (
        <section
          id="knowledge-panel-translations"
          role="tabpanel"
          aria-labelledby="knowledge-tab-translations"
          className="assistant-panel"
        >
          <KnowledgePairEditor items={items} onChanged={loadItems} />
        </section>
      ) : activeView === "information" ? (
        <section
          id="knowledge-panel-information"
          role="tabpanel"
          aria-labelledby="knowledge-tab-information"
          className="assistant-panel"
        >
          <KnowledgeInformation locale={locale} />
        </section>
      ) : (
        <section
          id="knowledge-panel-gaps"
          role="tabpanel"
          aria-labelledby="knowledge-tab-gaps"
          className="assistant-panel"
        >
          <div className="stack">
          <section className="stack">
            <div className="row-between">
              <div>
                <h2 className="section-title flush">{t("knowledge.gaps.title")}</h2>
                <p className="meta mt-4">{t("knowledge.gaps.description")}</p>
              </div>
              <div className="row">
                <label className="meta" htmlFor="gaps-days">
                  {t("knowledge.gaps.period")}
                </label>
                <select
                  id="gaps-days"
                  className="select select-inline"
                  value={gapDays}
                  onChange={(event) => changeGapDays(event.target.value)}
                >
                  {DAYS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.label)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {gapsError ? <ErrorState message={gapsError} onRetry={retryGaps} /> : null}

            {gapsLoading && !gaps ? (
              <LoadingState label={t("knowledge.gaps.loading")} />
            ) : null}

            {gaps && gaps.length === 0 ? (
              <EmptyState
                description={t("knowledge.gaps.empty", { days: gapDays })}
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
                          {question || t("knowledge.gaps.untitled")}
                        </span>
                        <span className="meta">
                          {gap.count === 1
                            ? t("knowledge.gaps.timesOne", { count: formatNumber(gap.count, locale) })
                            : t("knowledge.gaps.timesMany", { count: formatNumber(gap.count, locale) })}
                          {" · "}
                          {gap.locale === "en"
                            ? t("config.locale.en")
                            : gap.locale === "es"
                              ? t("config.locale.es")
                              : "—"}
                          {" · "}
                          {gap.lastSeen
                            ? formatDateTime(gap.lastSeen, tenantTimezone, locale)
                            : "—"}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={!question || pending}
                        onClick={() => applyGapAsQuestion(gap)}
                      >
                        {t("knowledge.gaps.useAsQuestion")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
          </div>
        </section>
      )}
      </div>
    </PageLayout>
  );
}
