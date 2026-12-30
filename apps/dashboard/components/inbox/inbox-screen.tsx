"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/components/i18n-provider";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { EmptyState } from "@/components/ui";
import { PageLayout } from "@/components/acme/page";
import {
  inboxHref,
  parseConversationParam,
  parseOwnerParam,
} from "@/lib/inbox";
import type {
  ConversationDetail,
  ConversationListItem,
  Lead,
  Owner,
} from "@/lib/types";
import { ContextPanel } from "./context-panel";
import { ConversationList } from "./conversation-list";
import { ConversationThread } from "./conversation-thread";

export function InboxScreen() {
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const router = useRouter();
  const searchParams = useSearchParams();

  const owner = parseOwnerParam(searchParams.get("owner"));
  const selectedId = parseConversationParam(searchParams.get("c"));

  const [conversations, setConversations] = useState<ConversationListItem[] | null>(null);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState<string | null>(null);

  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState<string | null>(null);

  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [contextOpen, setContextOpen] = useState(false);

  const listSeq = useRef(0);
  const leadsSeq = useRef(0);
  const detailSeq = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const navigate = useCallback(
    (
      input: { owner?: "" | Owner; conversationId?: string | null },
      mode: "push" | "replace" = "replace",
    ) => {
      const href = inboxHref(input);
      if (mode === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [router],
  );

  const loadConversations = useCallback(() => {
    const seq = ++listSeq.current;
    const query = owner ? `conversations?owner=${encodeURIComponent(owner)}` : "conversations";
    api<{ conversations: ConversationListItem[] }>(query)
      .then((data) => {
        if (seq !== listSeq.current) return;
        setConversations(data.conversations);
        setConversationsError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== listSeq.current) return;
        const fallback = tRef.current("inbox.error.conversations");
        setConversationsError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        if (seq === listSeq.current) setConversationsLoading(false);
      });
  }, [owner]);

  const loadLeads = useCallback((): Promise<void> => {
    const seq = ++leadsSeq.current;
    return api<{ leads: Lead[] }>("leads")
      .then((data) => {
        if (seq !== leadsSeq.current) return;
        setLeads(data.leads);
        setLeadsError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== leadsSeq.current) return;
        const fallback = tRef.current("inbox.error.leads");
        setLeadsError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        if (seq === leadsSeq.current) setLeadsLoading(false);
      });
  }, []);

  const loadDetail = useCallback(() => {
    if (!selectedId) return;

    const seq = ++detailSeq.current;
    api<ConversationDetail>(`conversations/${encodeURIComponent(selectedId)}`)
      .then((value) => {
        if (seq !== detailSeq.current) return;
        setDetail(value);
        setDetailError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== detailSeq.current) return;
        const fallback = tRef.current("inbox.error.conversation");
        setDetailError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      });
  }, [selectedId]);

  useEffect(() => {
    loadConversations();
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) {
        timer = setInterval(loadConversations, 15000);
      }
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
  }, [loadConversations]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    if (!selectedId) return;
    loadDetail();

    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) {
        timer = setInterval(loadDetail, 5000);
      }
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
  }, [selectedId, loadDetail]);

  useEffect(() => {
    if (!contextOpen) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [contextOpen]);

  const closeContext = useCallback(() => {
    setContextOpen(false);
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("[data-context-toggle]")?.focus();
    });
  }, []);

  const refreshThread = useCallback(() => {
    loadDetail();
    loadConversations();
  }, [loadDetail, loadConversations]);

  function handleOwnerChange(nextOwner: "" | Owner) {
    navigate({ owner: nextOwner, conversationId: selectedId }, "replace");
  }

  function handleSelectConversation(id: string) {
    setContextOpen(false);
    setDetailError(null);
    navigate({ owner, conversationId: id }, "push");
  }

  function handleBackToList() {
    setContextOpen(false);
    setDetailError(null);
    navigate({ owner, conversationId: null }, "push");
  }

  function retryConversations() {
    setConversationsLoading(true);
    loadConversations();
  }

  function retryLeads() {
    setLeadsLoading(true);
    loadLeads();
  }

  const activeDetail =
    detail && selectedId && detail.conversation.id === selectedId ? detail : null;

  return (
    <PageLayout
      title={t("inbox.title")}
      description={t("inbox.description")}
      contentClassName="gap-4"
    >
      <div className="inbox-page">
      <div className="inbox-grid" data-has-selection={selectedId ? "true" : "false"}>
        <ConversationList
          owner={owner}
          onOwnerChange={handleOwnerChange}
          items={conversations}
          loading={conversationsLoading}
          error={conversationsError}
          onRetry={retryConversations}
          selectedId={selectedId}
          onSelect={handleSelectConversation}
        />

        {selectedId ? (
          <ConversationThread
            key={selectedId}
            detail={activeDetail}
            loading={!activeDetail && !detailError}
            error={detailError}
            onRetry={() => loadDetail()}
            onRefresh={refreshThread}
            onBack={handleBackToList}
            onOpenContext={() => setContextOpen(true)}
          />
        ) : (
          <section className="inbox-thread-panel inbox-empty" aria-label={t("thread.aria")}>
            <EmptyState description={t("inbox.empty.selectConversation")} />
          </section>
        )}

        <aside className="inbox-context-panel" aria-label={t("inbox.context")}>
          {activeDetail ? (
            <ContextPanel
              conversation={activeDetail.conversation}
              leads={leads}
              leadsLoading={leadsLoading}
              leadsError={leadsError}
              onRetryLeads={retryLeads}
              onLeadUpdated={() => loadLeads()}
            />
          ) : (
            <EmptyState description={t("inbox.empty.selectContext")} />
          )}
        </aside>
      </div>

      {contextOpen && activeDetail ? (
        <dialog
          ref={dialogRef}
          className="context-dialog"
          aria-label={t("inbox.context")}
          onClose={() => setContextOpen(false)}
          onCancel={(event) => {
            event.preventDefault();
            closeContext();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeContext();
          }}
        >
          <div className="context-dialog-header">
            <h2 className="section-title flush">{t("inbox.context")}</h2>
            <button
              type="button"
              className="btn btn-secondary"
              aria-label={t("inbox.closeContext")}
              onClick={closeContext}
            >
              {t("common.close")}
            </button>
          </div>
          <ContextPanel
            conversation={activeDetail.conversation}
            leads={leads}
            leadsLoading={leadsLoading}
            leadsError={leadsError}
            onRetryLeads={retryLeads}
            onLeadUpdated={() => loadLeads()}
          />
        </dialog>
      ) : null}
      </div>
    </PageLayout>
  );
}
