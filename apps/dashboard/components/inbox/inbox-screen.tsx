"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
        setConversationsError(
          cause instanceof ApiError && cause.status >= 500
            ? "No se pudieron cargar las conversaciones."
            : messageFromBody(cause, "No se pudieron cargar las conversaciones."),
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
        setLeadsError(
          cause instanceof ApiError && cause.status >= 500
            ? "No se pudieron cargar los clientes."
            : messageFromBody(cause, "No se pudieron cargar los clientes."),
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
        setDetailError(
          cause instanceof ApiError && cause.status >= 500
            ? "No se pudo cargar la conversación."
            : messageFromBody(cause, "No se pudo cargar la conversación."),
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
        <h1 className="page-title">Bandeja</h1>
        <div className="view-toggle" role="group" aria-label="Vista de bandeja">
          <button
            type="button"
            className={tab === "conversaciones" ? "active" : undefined}
            aria-pressed={tab === "conversaciones"}
            onClick={() => handleViewChange("conversaciones")}
          >
            Conversaciones
          </button>
          <button
            type="button"
            className={tab === "clientes" ? "active" : undefined}
            aria-pressed={tab === "clientes"}
            onClick={() => handleViewChange("clientes")}
          >
            Clientes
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
            <section className="inbox-thread-panel inbox-empty" aria-label="Conversación">
              <EmptyState description="Selecciona una conversación de la lista para ver el hilo y responder." />
            </section>
          )}

          <aside className="inbox-context-panel" aria-label="Contexto">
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
              <EmptyState description="Selecciona una conversación para ver el contexto del cliente." />
            )}
          </aside>
        </div>
      )}

      {contextOpen && activeDetail ? (
        <dialog
          ref={dialogRef}
          className="context-dialog"
          aria-label="Contexto"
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
            <h2 className="section-title flush">Contexto</h2>
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Cerrar contexto"
              onClick={closeContext}
            >
              Cerrar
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
