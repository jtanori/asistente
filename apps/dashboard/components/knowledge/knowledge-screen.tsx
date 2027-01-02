"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import { PageLayout } from "@/components/acme/page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { HelpTip } from "@/components/help/help-tip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { OperationalStatusBadge } from "@/components/ui/status";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatNumber } from "@/lib/format";
import {
  knowledgeViewHref,
  parseKnowledgeView,
  type KnowledgeView,
} from "@/lib/knowledge-views";
import { cn } from "@/lib/utils";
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
import {
  findDuplicateKnowledgeItems,
  knowledgeFormSnapshotKey,
} from "@/lib/knowledge-faq";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import {
  useUnsavedChanges,
  useUnsavedChangesGuard,
} from "@/components/unsaved-changes-provider";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { ApiIssue, KnowledgeGap, KnowledgeItem } from "@/lib/types";
import { KnowledgeInformation } from "./knowledge-information";
import { KnowledgePairEditor } from "./knowledge-pair-editor";
import {
  KnowledgeEmpty,
  KnowledgeErrorState,
  KnowledgeErrorSummary,
  KnowledgeLoading,
} from "./knowledge-state";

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewParam = parseKnowledgeView(searchParams.get("view"));
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const activeView = viewParam;
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [archivedItems, setArchivedItems] = useState<KnowledgeItem[] | null>(null);
  const [archivedLoading, setArchivedLoading] = useState(false);
  const [archivedError, setArchivedError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<KnowledgeStatusFilter>("active");
  const [localeFilter, setLocaleFilter] = useState<KnowledgeLocaleFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [form, setFormState] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [conflict, setConflict] = useState<KnowledgeConflict | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    key: string;
    matches: KnowledgeItem[];
  } | null>(null);
  const [confirmedDuplicateKey, setConfirmedDuplicateKey] = useState<string | null>(
    null,
  );

  function setForm(updater: FormState | ((previous: FormState) => FormState)) {
    setDuplicateWarning(null);
    setConfirmedDuplicateKey(null);
    setFormState(updater);
  }

  const [gapDays, setGapDays] = useState("30");
  const [gaps, setGaps] = useState<KnowledgeGap[] | null>(null);
  const [gapsError, setGapsError] = useState<string | null>(null);
  const [gapsLoading, setGapsLoading] = useState(true);
  const [gapActionPending, setGapActionPending] = useState<
    Record<string, "resolved" | "dismissed" | "linked">
  >({});
  const [gapActionError, setGapActionError] = useState<string | null>(null);
  const [gapActionNotice, setGapActionNotice] = useState<string | null>(null);
  const [dismissGap, setDismissGap] = useState<KnowledgeGap | null>(null);
  const [dismissReturnFocusId, setDismissReturnFocusId] = useState<string | null>(
    null,
  );
  const [linkGap, setLinkGap] = useState<KnowledgeGap | null>(null);
  const [linkGapItemId, setLinkGapItemId] = useState<string | null>(null);
  const [linkReturnFocusId, setLinkReturnFocusId] = useState<string | null>(null);

  const questionInputRef = useRef<HTMLInputElement>(null);
  const pendingQuestionFocusRef = useRef(false);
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
    if (activeView !== "questions" || !pendingQuestionFocusRef.current) return;
    const input = questionInputRef.current;
    if (!input) return;
    pendingQuestionFocusRef.current = false;
    input.scrollIntoView({ block: "center", behavior: "smooth" });
    input.focus();
  }, [activeView]);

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

  const loadGapsRef = useRef(loadGaps);
  useEffect(() => {
    loadGapsRef.current = loadGaps;
  }, [loadGaps]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    loadGaps();
  }, [loadGaps]);

  function applyView(next: KnowledgeView) {
    router.replace(knowledgeViewHref(next), { scroll: false });
  }

  function changeView(next: KnowledgeView) {
    if (next === activeView) return;
    if (
      (activeView === "information" || activeView === "translations") &&
      next !== activeView
    ) {
      confirmDiscard(() => applyView(next));
      return;
    }
    applyView(next);
  }

  function clearFeedback() {
    setError(null);
    setIssues([]);
    setNotice(null);
  }

  async function persistForm(submittedForm: FormState) {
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

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const submittedForm = form;
    clearFeedback();
    const matches = findDuplicateKnowledgeItems(items ?? [], {
      question: submittedForm.question,
      locale: submittedForm.locale,
      excludeId: submittedForm.id,
    });
    const snapshot = knowledgeFormSnapshotKey(submittedForm);
    if (matches.length > 0 && confirmedDuplicateKey !== snapshot) {
      setDuplicateWarning({ key: snapshot, matches });
      return;
    }
    setDuplicateWarning(null);
    await persistForm(submittedForm);
  }

  function keepEditingDuplicate() {
    setDuplicateWarning(null);
    questionInputRef.current?.focus();
  }

  function confirmDuplicateSave() {
    if (!duplicateWarning || pending) return;
    const key = duplicateWarning.key;
    const current = formRef.current;
    if (knowledgeFormSnapshotKey(current) !== key) {
      setDuplicateWarning(null);
      return;
    }
    setConfirmedDuplicateKey(key);
    setDuplicateWarning(null);
    void persistForm(current);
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
      pendingQuestionFocusRef.current = true;
      router.replace(knowledgeViewHref("questions"), { scroll: false });
      setForm((previous) => ({
        ...EMPTY_FORM,
        locale: gap.locale === "en" ? "en" : gap.locale === "es" ? "es" : previous.locale,
        question,
      }));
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

  function gapKeyFor(gap: KnowledgeGap): string {
    return `${gap.normalizedQuestion ?? ""}\u0000${gap.locale ?? ""}`;
  }

  function gapDisplayQuestion(gap: KnowledgeGap): string {
    return (
      gap.sampleQuestion?.trim() ||
      gap.normalizedQuestion?.trim() ||
      t("knowledge.gaps.untitled")
    );
  }

  function focusGapControlAfterDialog(preferredId: string | null) {
    const preferred = preferredId
      ? document.getElementById(preferredId)
      : null;
    if (
      preferred instanceof HTMLElement &&
      !preferred.matches(":disabled, [aria-disabled='true']")
    ) {
      preferred.focus();
      return;
    }
    const panel = document.getElementById("knowledge-panel-gaps");
    const fallback = panel?.querySelector<HTMLElement>(
      'button:not([disabled]), [role="combobox"]:not([disabled]), input:not([disabled]), select:not([disabled])',
    );
    fallback?.focus();
  }

  function publishedItemsForGap(gap: KnowledgeGap): KnowledgeItem[] {
    const locale =
      gap.locale === "es" || gap.locale === "en" ? gap.locale : null;
    return (items ?? []).filter(
      (item) =>
        item.status === "published" &&
        (locale === null || item.locale === locale),
    );
  }

  async function submitGapDisposition(
    gap: KnowledgeGap,
    disposition: "resolved" | "dismissed" | "linked",
    knowledgeItemId?: string,
  ) {
    const normalizedQuestion = gap.normalizedQuestion?.trim();
    if (!normalizedQuestion) return;
    const key = gapKeyFor(gap);
    if (gapActionPending[key]) return;
    setGapActionError(null);
    setGapActionNotice(null);
    setGapActionPending((previous) => ({ ...previous, [key]: disposition }));
    try {
      if (!(await verifySessionBeforeWrite())) return;
      await api("knowledge-gaps/disposition", {
        method: "PATCH",
        body: {
          normalizedQuestion,
          locale:
            gap.locale === "es" || gap.locale === "en" ? gap.locale : null,
          disposition,
          ...(disposition === "linked" && knowledgeItemId
            ? { knowledgeItemId }
            : {}),
        },
      });
      if (!mountedRef.current) return;
      setGapActionNotice(
        t(
          disposition === "resolved"
            ? "knowledge.gaps.notice.resolved"
            : disposition === "dismissed"
              ? "knowledge.gaps.notice.dismissed"
              : "knowledge.gaps.notice.linked",
        ),
      );
      loadGapsRef.current();
    } catch {
      if (!mountedRef.current) return;
      setGapActionError(t("knowledge.gaps.actionError"));
    } finally {
      if (mountedRef.current) {
        setGapActionPending((previous) => {
          const next = { ...previous };
          delete next[key];
          return next;
        });
      }
    }
  }

  function openDismissGap(gap: KnowledgeGap, index: number) {
    setGapActionError(null);
    setGapActionNotice(null);
    setDismissReturnFocusId(`gap-dismiss-${index}`);
    setDismissGap(gap);
  }

  function confirmDismissGap() {
    const gap = dismissGap;
    setDismissGap(null);
    if (gap) void submitGapDisposition(gap, "dismissed");
  }

  function openLinkGap(gap: KnowledgeGap, index: number) {
    setGapActionError(null);
    setGapActionNotice(null);
    setLinkReturnFocusId(`gap-link-${index}`);
    const candidates = publishedItemsForGap(gap);
    setLinkGap(gap);
    setLinkGapItemId(candidates.length === 1 ? (candidates[0]?.id ?? null) : null);
  }

  function confirmLinkGap() {
    const gap = linkGap;
    const itemId = linkGapItemId;
    setLinkGap(null);
    setLinkGapItemId(null);
    if (gap && itemId) void submitGapDisposition(gap, "linked", itemId);
  }

  function retryGaps() {
    setGapsLoading(true);
    setGapActionError(null);
    setGapActionNotice(null);
    loadGaps();
  }

  function changeGapDays(value: string) {
    setGapDays(value);
    setGapsLoading(true);
    setGaps(null);
    setGapActionError(null);
    setGapActionNotice(null);
  }

  const activeViewTitle =
    activeView === "questions"
      ? t("knowledge.tabs.questions")
      : activeView === "translations"
        ? t("knowledge.tabs.translations")
        : activeView === "gaps"
          ? t("knowledge.tabs.gaps")
          : t("knowledge.tabs.information");
  const activeViewDescription =
    activeView === "questions"
      ? t("knowledge.publishedOnly")
      : activeView === "translations"
        ? t("knowledge.pair.description")
        : activeView === "gaps"
          ? t("knowledge.gaps.description")
          : t("knowledge.information.help");

  if (!items && !error) {
    return (
      <PageLayout
        title={activeViewTitle}
        description={activeViewDescription}
        contentClassName="gap-4"
      >
        <KnowledgeLoading label={t("knowledge.loading")} block />
      </PageLayout>
    );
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
        <span className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            disabled={pending || restoringId !== null}
            onClick={() => void restore(item)}
          >
            {restoringId === item.id ? t("knowledge.restoring") : t("knowledge.restore")}
          </Button>
        </span>
      );
    }
    return (
      <span className="flex flex-wrap items-center gap-2">
        {item.status === "draft" ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            disabled={publishingId !== null || pending || form.id === item.id}
            onClick={() => publish(item)}
          >
            {publishingId === item.id ? t("knowledge.publishing") : t("knowledge.publish")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0"
          disabled={pending || publishingId !== null}
          onClick={() => edit(item)}
        >
          {t("knowledge.edit")}
        </Button>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0"
          disabled={pending || publishingId !== null}
          onClick={() => archive(item)}
        >
          {t("knowledge.archive")}
        </Button>
      </span>
    );
  }

  return (
    <PageLayout
      title={activeViewTitle}
      description={activeViewDescription}
      contentClassName="gap-4"
    >
      <div className="grid min-w-0 gap-4">
        {error ? (
          <KnowledgeErrorState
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
        {notice ? (
          <Alert variant="success">
            <AlertDescription className="text-foreground">
              {notice}
            </AlertDescription>
          </Alert>
        ) : null}

        {activeView === "questions" ? (
          <section
            id="knowledge-panel-questions"
            aria-label={t("knowledge.tabs.questions")}
            className="min-w-0"
          >
            <div className="grid min-w-0 gap-4 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start">
              <div className="grid min-w-0 gap-4 rounded-lg border border-border bg-inset p-3">
                              <section className="grid gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {t("knowledge.tabs.questions")}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => {
                          if (dirty) confirmDiscard(discardForm);
                          else discardForm();
                        }}
                      >
                        {t("knowledge.heading.new")}
                      </Button>
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="knowledge-search" className="text-xs text-muted-foreground">
                        {t("knowledge.filters.searchLabel")}
                      </Label>
                      <Input
                        id="knowledge-search"
                        type="search"
                        value={searchQuery}
                        placeholder={t("knowledge.filters.searchPlaceholder")}
                        onChange={(event) => setSearchQuery(event.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="grid min-w-0 gap-1.5">
                        <Label
                          htmlFor="knowledge-status-filter"
                          className="text-xs text-muted-foreground"
                        >
                          {t("knowledge.filters.statusLabel")}
                        </Label>
                        <SelectField
                          id="knowledge-status-filter"
                          className="min-w-0"
                          value={statusFilter}
                          options={[
                            { value: "active", label: t("knowledge.filters.status.active") },
                            { value: "published", label: t("knowledge.filters.status.published") },
                            { value: "draft", label: t("knowledge.filters.status.draft") },
                            { value: "archived", label: t("knowledge.filters.status.archived") },
                          ]}
                          onValueChange={(value) => {
                            const next = value as KnowledgeStatusFilter;
                            setStatusFilter(next);
                            setCategoryFilter("all");
                            if (next === "archived" && archivedItems === null) {
                              loadArchivedItems();
                            }
                          }}
                        />
                      </div>
                      <div className="grid min-w-0 gap-1.5">
                        <Label
                          htmlFor="knowledge-locale-filter"
                          className="text-xs text-muted-foreground"
                        >
                          {t("knowledge.filters.localeLabel")}
                        </Label>
                        <SelectField
                          id="knowledge-locale-filter"
                          className="min-w-0"
                          value={localeFilter}
                          options={[
                            { value: "all", label: t("knowledge.filters.allLocales") },
                            { value: "es", label: t("config.locale.es") },
                            { value: "en", label: t("config.locale.en") },
                          ]}
                          onValueChange={(value) =>
                            setLocaleFilter(value as KnowledgeLocaleFilter)
                          }
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label
                        htmlFor="knowledge-category-filter"
                        className="text-xs text-muted-foreground"
                      >
                        {t("knowledge.filters.categoryLabel")}
                      </Label>
                      <SelectField
                        id="knowledge-category-filter"
                        value={categoryFilter}
                        options={[
                          { value: "all", label: t("knowledge.filters.allCategories") },
                          ...categories.map((category) => ({
                            value: category,
                            label: category,
                          })),
                        ]}
                        onValueChange={setCategoryFilter}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {t("knowledge.tabs.questions")}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => {
                          if (dirty) confirmDiscard(discardForm);
                          else discardForm();
                        }}
                      >
                        {t("knowledge.heading.new")}
                      </Button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor="knowledge-search">
                          {t("knowledge.filters.searchLabel")}
                        </Label>
                        <Input
                          id="knowledge-search"
                          type="search"
                          value={searchQuery}
                          placeholder={t("knowledge.filters.searchPlaceholder")}
                          onChange={(event) => setSearchQuery(event.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="knowledge-status-filter">
                          {t("knowledge.filters.statusLabel")}
                        </Label>
                        <SelectField
                          id="knowledge-status-filter"
                          value={statusFilter}
                          options={[
                            { value: "active", label: t("knowledge.filters.status.active") },
                            { value: "published", label: t("knowledge.filters.status.published") },
                            { value: "draft", label: t("knowledge.filters.status.draft") },
                            { value: "archived", label: t("knowledge.filters.status.archived") },
                          ]}
                          onValueChange={(value) => {
                            const next = value as KnowledgeStatusFilter;
                            setStatusFilter(next);
                            setCategoryFilter("all");
                            if (next === "archived" && archivedItems === null) {
                              loadArchivedItems();
                            }
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor="knowledge-locale-filter">
                          {t("knowledge.filters.localeLabel")}
                        </Label>
                        <SelectField
                          id="knowledge-locale-filter"
                          value={localeFilter}
                          options={[
                            { value: "all", label: t("knowledge.filters.allLocales") },
                            { value: "es", label: t("config.locale.es") },
                            { value: "en", label: t("config.locale.en") },
                          ]}
                          onValueChange={(value) =>
                            setLocaleFilter(value as KnowledgeLocaleFilter)
                          }
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="knowledge-category-filter">
                          {t("knowledge.filters.categoryLabel")}
                        </Label>
                        <SelectField
                          id="knowledge-category-filter"
                          value={categoryFilter}
                          options={[
                            { value: "all", label: t("knowledge.filters.allCategories") },
                            ...categories.map((category) => ({
                              value: category,
                              label: category,
                            })),
                          ]}
                          onValueChange={setCategoryFilter}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground" aria-live="polite">
                        {filteredItems
                          ? t("knowledge.filters.count", { count: filteredItems.length })
                          : ""}
                      </p>
                      {filtersDirty ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto p-0"
                          onClick={resetFilters}
                        >
                          {t("knowledge.filters.reset")}
                        </Button>
                      ) : null}
                    </div>

                    {archivedMode && archivedLoading && !archivedItems ? (
                      <KnowledgeLoading label={t("knowledge.loading")} block />
                    ) : archivedMode && archivedError ? (
                      <KnowledgeErrorState
                        message={archivedError}
                        onRetry={loadArchivedItems}
                      />
                    ) : sourceItems === null ? null : sourceItems.length === 0 ? (
                      <KnowledgeEmpty
                        description={
                          archivedMode
                            ? t("knowledge.filters.emptyArchived")
                            : t("knowledge.saved.empty")
                        }
                      />
                    ) : filteredItems && filteredItems.length === 0 ? (
                      <KnowledgeEmpty description={t("knowledge.filters.emptyFiltered")} />
                    ) : filteredItems ? (
                      <ul
                        data-slot="knowledge-cards"
                        className="grid gap-0 divide-y divide-border-subtle"
                        aria-label={t("knowledge.saved.aria")}
                      >
                        {filteredItems.map((item) => {
                          const selected = form.id === item.id;
                          return (
                            <li
                              key={item.id}
                              role="row"
                              aria-label={item.question}
                              data-selected={selected ? "true" : undefined}
                              className={cn(
                                "grid gap-1.5 border-l-[3px] px-2 py-2.5",
                                selected
                                  ? "border-l-primary bg-brand-soft"
                                  : "border-l-transparent hover:bg-hover",
                              )}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <strong className="break-words text-sm font-medium text-foreground">
                                  {item.question}
                                </strong>
                                <OperationalStatusBadge
                                  tone={
                                    item.status === "published"
                                      ? "success"
                                      : item.status === "archived"
                                        ? "neutral"
                                        : "warning"
                                  }
                                >
                                  {statusLabel(item.status, t)}
                                </OperationalStatusBadge>
                              </div>
                              <p className="line-clamp-2 break-words text-xs text-secondary-text">
                                {item.answer}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {item.category || "—"} ·{" "}
                                {item.locale === "en"
                                  ? t("config.locale.en")
                                  : t("config.locale.es")}{" "}
                                · {formatDateTime(item.updatedAt, tenantTimezone, locale)}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                {itemActions(item, archivedMode)}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </section>
              </div>
              <div className="grid min-w-0 gap-4 rounded-lg border border-border bg-card p-4">
                              <section className="grid gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold">
                        {form.id ? t("knowledge.heading.edit") : t("knowledge.heading.new")}
                      </h2>
                      <HelpTip
                        label={t("knowledge.help.faq.label")}
                        title={t("knowledge.help.faq.title")}
                        moreHref="/help#knowledge-faq"
                      >
                        {t("knowledge.help.faq.body")}
                      </HelpTip>
                    </div>

                    {activeConflict ? (
                      <div
                        className="grid gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm"
                        role="alert"
                        aria-live="assertive"
                      >
                        <p className="font-semibold">{t("knowledge.conflict.title")}</p>
                        <p className="text-muted-foreground">{t("knowledge.conflict.message")}</p>
                        <div className="grid gap-2">
                          <p className="text-xs text-muted-foreground">
                            {t("knowledge.conflict.version", {
                              date: formatDateTime(
                                activeConflict.serverItem.updatedAt,
                                tenantTimezone,
                                locale,
                              ),
                              status: statusLabel(activeConflict.serverItem.status, t),
                            })}
                          </p>
                          <p className="break-words">
                            <strong>{t("knowledge.conflict.question")}</strong>{" "}
                            {activeConflict.serverItem.question}
                          </p>
                          <p className="break-words">
                            <strong>{t("knowledge.conflict.answer")}</strong>{" "}
                            {activeConflict.serverItem.answer}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {t("knowledge.conflict.meta", {
                              category: activeConflict.serverItem.category,
                              locale:
                                activeConflict.serverItem.locale === "en"
                                  ? t("config.locale.en")
                                  : t("config.locale.es"),
                            })}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={pending}
                            onClick={adoptCurrentRevision}
                          >
                            {t("knowledge.conflict.adopt")}
                          </Button>
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto p-0"
                            disabled={pending}
                            onClick={loadServerVersion}
                          >
                            {t("knowledge.conflict.discard")}
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    <form onSubmit={submit} className="grid gap-4">
                      <KnowledgeErrorSummary innerRef={errorSummaryRef} issues={issues} />

                      {duplicateWarning ? (
                        <Alert variant="warning">
                          <AlertTitle>{t("knowledge.duplicate.title")}</AlertTitle>
                          <AlertDescription className="grid gap-2">
                            <p>{t("knowledge.duplicate.message")}</p>
                            <ul className="grid list-disc gap-1 pl-4">
                              {duplicateWarning.matches.map((match) => (
                                <li key={match.id} className="break-words">
                                  <span className="font-medium">{match.question}</span>
                                  <span className="text-muted-foreground">
                                    {" · "}
                                    {statusLabel(match.status, t)} · {match.category || "—"}
                                  </span>
                                </li>
                              ))}
                            </ul>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={pending}
                                onClick={keepEditingDuplicate}
                              >
                                {t("knowledge.duplicate.keepEditing")}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={pending}
                                onClick={confirmDuplicateSave}
                              >
                                {t("knowledge.duplicate.saveAnyway")}
                              </Button>
                            </div>
                          </AlertDescription>
                        </Alert>
                      ) : null}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                          <Label htmlFor="categoria">
                            {t("knowledge.form.category")}
                          </Label>
                          <Input
                            id="categoria"
                            value={form.category}
                            placeholder={t("knowledge.form.categoryPlaceholder")}
                            disabled={pending}
                            aria-invalid={issueFor("category") ? true : undefined}
                            aria-describedby={
                              issueFor("category") ? "err-category" : undefined
                            }
                            onChange={(event) =>
                              setForm({ ...form, category: event.target.value })
                            }
                          />
                          {issueFor("category") ? (
                            <p id="err-category" className="text-xs text-destructive">
                              {issueFor("category")}
                            </p>
                          ) : null}
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="idioma">{t("knowledge.form.language")}</Label>
                          <SelectField
                            id="idioma"
                            value={form.locale}
                            disabled={pending}
                            options={[
                              { value: "es", label: t("config.locale.es") },
                              { value: "en", label: t("config.locale.en") },
                            ]}
                            onValueChange={(value) =>
                              setForm({ ...form, locale: value })
                            }
                            aria-invalid={issueFor("locale") ? true : undefined}
                            aria-describedby={issueFor("locale") ? "err-locale" : undefined}
                          />
                          {issueFor("locale") ? (
                            <p id="err-locale" className="text-xs text-destructive">
                              {issueFor("locale")}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="pregunta">{t("knowledge.form.question")}</Label>
                        <Input
                          id="pregunta"
                          ref={questionInputRef}
                          value={form.question}
                          placeholder={t("knowledge.form.questionPlaceholder")}
                          disabled={pending}
                          aria-invalid={issueFor("question") ? true : undefined}
                          aria-describedby={
                            issueFor("question") ? "err-question" : undefined
                          }
                          onChange={(event) =>
                            setForm({ ...form, question: event.target.value })
                          }
                        />
                        {issueFor("question") ? (
                          <p id="err-question" className="text-xs text-destructive">
                            {issueFor("question")}
                          </p>
                        ) : null}
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor="respuesta">{t("knowledge.form.answer")}</Label>
                        <Textarea
                          id="respuesta"
                          value={form.answer}
                          placeholder={t("knowledge.form.answerPlaceholder")}
                          disabled={pending}
                          aria-invalid={issueFor("answer") ? true : undefined}
                          aria-describedby={issueFor("answer") ? "err-answer" : undefined}
                          onChange={(event) =>
                            setForm({ ...form, answer: event.target.value })
                          }
                        />
                        {issueFor("answer") ? (
                          <p id="err-answer" className="text-xs text-destructive">
                            {issueFor("answer")}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="submit" disabled={pending} loading={pending}>
                          {pending ? t("knowledge.form.saving") : t("knowledge.form.save")}
                        </Button>
                        {form.id ? (
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto p-0"
                            disabled={pending}
                            onClick={discardForm}
                          >
                            {t("knowledge.form.cancel")}
                          </Button>
                        ) : null}
                      </div>
                    </form>

                    <section
                      data-slot="knowledge-answer-preview"
                      aria-labelledby="knowledge-preview-title"
                      className="grid min-w-0 gap-2 rounded-lg border border-border bg-muted/30 p-3"
                    >
                      <h3 id="knowledge-preview-title" className="text-sm font-semibold">
                        {t("knowledge.preview.title")}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {t("knowledge.preview.note")}
                      </p>
                      {!form.question.trim() && !form.answer.trim() ? (
                        <p className="text-sm text-muted-foreground">
                          {t("knowledge.preview.empty")}
                        </p>
                      ) : (
                        <div className="grid min-w-0 gap-2">
                          <p className="text-xs text-muted-foreground">
                            {t("knowledge.form.language")}:{" "}
                            {form.locale === "en"
                              ? t("config.locale.en")
                              : t("config.locale.es")}
                          </p>
                          <div className="grid gap-1">
                            <p className="text-xs font-medium text-foreground">
                              {t("knowledge.form.question")}
                            </p>
                            <p className="whitespace-pre-wrap break-words text-sm">
                              {form.question.trim() ||
                                t("knowledge.preview.questionEmpty")}
                            </p>
                          </div>
                          <div className="grid gap-1">
                            <p className="text-xs font-medium text-foreground">
                              {t("knowledge.form.answer")}
                            </p>
                            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                              {form.answer.trim() || t("knowledge.preview.answerEmpty")}
                            </p>
                          </div>
                        </div>
                      )}
                    </section>
                  </section>


              </div>
            </div>
          </section>
        ) : activeView === "translations" ? (
          <section
            id="knowledge-panel-translations"
            aria-label={t("knowledge.tabs.translations")}
            className="min-w-0"
          >
            <KnowledgePairEditor items={items} onChanged={loadItems} />
          </section>
        ) : activeView === "information" ? (
          <section
            id="knowledge-panel-information"
            aria-label={t("knowledge.tabs.information")}
            className="min-w-0"
          >
            <KnowledgeInformation locale={locale} />
          </section>
        ) : (
          <section
            id="knowledge-panel-gaps"
            aria-label={t("knowledge.tabs.gaps")}
            className="min-w-0"
          >
            <div className="grid min-w-0 gap-4">
              <section className="grid gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="grid gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold">
                        {t("knowledge.gaps.title")}
                      </h2>
                      <HelpTip
                        label={t("knowledge.help.gaps.label")}
                        title={t("knowledge.help.gaps.title")}
                        moreHref="/help#knowledge-gaps"
                      >
                        {t("knowledge.help.gaps.body")}
                      </HelpTip>
                    </div>

                  </div>
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor="gaps-days"
                      className="text-xs text-muted-foreground"
                    >
                      {t("knowledge.gaps.period")}
                    </Label>
                    <SelectField
                      id="gaps-days"
                      className="w-44"
                      value={gapDays}
                      options={DAYS_OPTIONS.map((option) => ({
                        value: option.value,
                        label: t(option.label),
                      }))}
                      onValueChange={changeGapDays}
                    />
                  </div>
                </div>

                <Alert variant="info">
                  <AlertDescription>{t("knowledge.gaps.info")}</AlertDescription>
                </Alert>
                {gapsError ? (
                  <KnowledgeErrorState message={gapsError} onRetry={retryGaps} />
                ) : null}
                {gapActionError ? (
                  <Alert variant="destructive">
                    <AlertDescription>{gapActionError}</AlertDescription>
                  </Alert>
                ) : null}
                {gapActionNotice ? (
                  <Alert variant="success">
                    <AlertDescription className="text-foreground">
                      {gapActionNotice}
                    </AlertDescription>
                  </Alert>
                ) : null}

                {gapsLoading && !gaps ? (
                  <KnowledgeLoading label={t("knowledge.gaps.loading")} />
                ) : null}

                {gaps && gaps.length === 0 ? (
                  <KnowledgeEmpty
                    description={t("knowledge.gaps.empty", { days: gapDays })}
                  />
                ) : null}

                {gaps && gaps.length > 0 ? (
                  <ul className="grid gap-2">
                    {gaps.map((gap, index) => {
                      const question = gapDisplayQuestion(gap);
                      const key = gapKeyFor(gap);
                      const actionPending = gapActionPending[key];
                      const linkCandidates = publishedItemsForGap(gap);
                      const actionDisabled =
                        !gap.normalizedQuestion?.trim() ||
                        pending ||
                        actionPending !== undefined;
                      return (
                        <li
                          key={`${gap.normalizedQuestion ?? "gap"}:${gap.locale ?? ""}:${index}`}
                          className="grid gap-3 border-b border-border-subtle pb-3 last:border-b-0"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="grid min-w-0 gap-1">
                              <span className="break-words text-sm font-medium">
                                {question}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {gap.count === 1
                                  ? t("knowledge.gaps.timesOne", {
                                      count: formatNumber(gap.count, locale),
                                    })
                                  : t("knowledge.gaps.timesMany", {
                                      count: formatNumber(gap.count, locale),
                                    })}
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
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={!question || pending}
                              onClick={() => applyGapAsQuestion(gap)}
                            >
                              {t("knowledge.gaps.useAsQuestion")}
                            </Button>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={actionDisabled}
                              aria-label={t("knowledge.gaps.resolveAria", { question })}
                              onClick={() =>
                                void submitGapDisposition(gap, "resolved")
                              }
                            >
                              {actionPending === "resolved"
                                ? t("knowledge.gaps.saving")
                                : t("knowledge.gaps.resolve")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              id={`gap-dismiss-${index}`}
                              disabled={actionDisabled}
                              aria-label={t("knowledge.gaps.dismissAria", { question })}
                              onClick={() => openDismissGap(gap, index)}
                            >
                              {actionPending === "dismissed"
                                ? t("knowledge.gaps.saving")
                                : t("knowledge.gaps.dismiss")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              id={`gap-link-${index}`}
                              disabled={actionDisabled || linkCandidates.length === 0}
                              aria-label={t("knowledge.gaps.linkAria", { question })}
                              onClick={() => openLinkGap(gap, index)}
                            >
                              {actionPending === "linked"
                                ? t("knowledge.gaps.saving")
                                : t("knowledge.gaps.link")}
                            </Button>
                            {linkCandidates.length === 0 ? (
                              <p className="text-xs text-muted-foreground">
                                {t("knowledge.gaps.linkUnavailable")}
                              </p>
                            ) : null}
                          </div>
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

      <AlertDialog
        open={dismissGap !== null}
        onOpenChange={(open) => {
          if (!open) setDismissGap(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            focusGapControlAfterDialog(dismissReturnFocusId);
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("knowledge.gaps.dismissDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("knowledge.gaps.dismissDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("knowledge.gaps.dismissDialog.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                confirmDismissGap();
              }}
            >
              {t("knowledge.gaps.dismissDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={linkGap !== null}
        onOpenChange={(open) => {
          if (!open) {
            setLinkGap(null);
            setLinkGapItemId(null);
          }
        }}
      >
        <AlertDialogContent
          className="max-h-[85svh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            focusGapControlAfterDialog(linkReturnFocusId);
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("knowledge.gaps.linkDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("knowledge.gaps.linkDialog.description", {
                question: linkGap ? gapDisplayQuestion(linkGap) : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div
            role="radiogroup"
            aria-label={t("knowledge.gaps.linkDialog.title")}
            className="grid max-h-64 gap-2 overflow-y-auto"
          >
            {(linkGap ? publishedItemsForGap(linkGap) : []).map((item) => {
              const radioId = `gap-link-item-${item.id}`;
              return (
                <label
                  key={item.id}
                  htmlFor={radioId}
                  className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2 text-sm"
                >
                  <input
                    id={radioId}
                    type="radio"
                    name="gap-link-item"
                    checked={linkGapItemId === item.id}
                    onChange={() => setLinkGapItemId(item.id)}
                    className="mt-1"
                  />
                  <span className="grid min-w-0 gap-0.5">
                    <span className="break-words font-medium">{item.question}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.category} ·{" "}
                      {item.locale === "en"
                        ? t("config.locale.en")
                        : t("config.locale.es")}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("knowledge.gaps.linkDialog.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!linkGapItemId}
              onClick={(event) => {
                event.preventDefault();
                confirmLinkGap();
              }}
            >
              {t("knowledge.gaps.linkDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
}
