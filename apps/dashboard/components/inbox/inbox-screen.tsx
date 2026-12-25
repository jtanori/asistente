"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/components/i18n-provider";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { EmptyState } from "@/components/ui";
import {
  inboxHref,
  parseConversationParam,
  parseOwnerParam,
  parseTabParam,
  type InboxTab,
} from "@/lib/inbox";
import type {
  ConversationDetail,
  ConversationListItem,
  Lead,
  Owner,
} from "@/lib/types";
import { ClientsView } from "./clients-view";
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
  const tab = parseTabParam(searchParams.get("tab"));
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
      input: { owner?: "" | Owner; conversationId?: string | null; tab?: InboxTab },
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

  const loadLeads = useCallback(() => {
    const seq = ++leadsSeq.current;
    api<{ leads: Lead[] }>("leads")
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
    navigate({ owner: nextOwner, conversationId: selectedId, tab }, "replace");
  }

  function handleSelectConversation(id: string) {
    setContextOpen(false);
    setDetailError(null);
    navigate({ owner, conversationId: id, tab: "conversaciones" }, "push");
  }

  function handleViewChange(nextTab: InboxTab) {
    setContextOpen(false);
    navigate(
      {
        owner,
        tab: nextTab,
        conversationId: nextTab === "clientes" ? null : selectedId,
      },
      "push",
    );
  }

  function handleOpenClients() {
    setContextOpen(false);
    navigate({ owner, tab: "clientes", conversationId: null }, "push");
  }

  function handleOpenConversation(conversationId: string) {
    setContextOpen(false);
    setDetailError(null);
    navigate({ owner, conversationId, tab: "conversaciones" }, "push");
  }

  function handleBackToList() {
    setContextOpen(false);
    setDetailError(null);
    navigate({ owner, conversationId: null, tab: "conversaciones" }, "push");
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
    <div className="inbox-page">
      <div className="inbox-toolbar">
        <h1 className="page-title">{t("inbox.title")}</h1>
        <div className="view-toggle" role="group" aria-label={t("inbox.viewToggle")}>
          <button
            type="button"
            className={tab === "conversaciones" ? "active" : undefined}
            aria-pressed={tab === "conversaciones"}
            onClick={() => handleViewChange("conversaciones")}
          >
            {t("inbox.tab.conversations")}
          </button>
          <button
            type="button"
            className={tab === "clientes" ? "active" : undefined}
            aria-pressed={tab === "clientes"}
            onClick={() => handleViewChange("clientes")}
          >
            {t("inbox.tab.clients")}
          </button>
        </div>
      </div>

      {tab === "clientes" ? (
        <ClientsView
          leads={leads}
          loading={leadsLoading}
          error={leadsError}
          onRetry={retryLeads}
          conversations={conversations}
          onOpenConversation={handleOpenConversation}
          onLeadUpdated={() => loadLeads()}
        />
      ) : (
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
                onOpenClients={handleOpenClients}
              />
            ) : (
              <EmptyState description={t("inbox.empty.selectContext")} />
            )}
          </aside>
        </div>
      )}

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
            onOpenClients={() => {
              setContextOpen(false);
              handleOpenClients();
            }}
          />
        </dialog>
      ) : null}
    </div>
  );
}
