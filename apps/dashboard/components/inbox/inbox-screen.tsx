"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/components/i18n-provider";
import { MasterDetailBlock } from "@/components/master-detail-block";
import { ThreeColumnBlock } from "@/components/three-column-block";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ApiError, api, messageFromBody } from "@/lib/api";
import {
  inboxHref,
  leadsForPhone,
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
import {
  ConversationFilters,
  ConversationRow,
  type InboxConversationItem,
} from "./conversation-list";
import { ConversationThread } from "./conversation-thread";
import { InboxBoardLoading } from "./inbox-state";
import { PanelRightOpen } from "lucide-react";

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
  const [conversationsOwner, setConversationsOwner] = useState<"" | Owner | null>(null);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState<string | null>(null);

  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState<string | null>(null);

  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [contextOpen, setContextOpen] = useState(false);
  const [contextCollapsed, setContextCollapsed] = useState(false);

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
        setConversationsOwner(owner);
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
    if (!conversations || conversations.length === 0) return;
    if (conversationsOwner !== owner) return;
    if (selectedId && conversations.some((conversation) => conversation.id === selectedId)) return;
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) return;
    const first = conversations[0];
    if (!first) return;
    navigate({ owner, conversationId: first.id }, "replace");
  }, [conversations, conversationsOwner, selectedId, owner, navigate]);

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

  function handleContextToggle() {
    const desktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1280px)").matches;
    if (desktop) {
      setContextCollapsed((collapsed) => !collapsed);
      return;
    }
    setContextOpen(true);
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
  const activeLead =
    activeDetail && leads
      ? (leadsForPhone(leads, activeDetail.conversation.phone)[0] ?? null)
      : null;

  const masterItems: InboxConversationItem[] | undefined = conversations?.map(
    (conversation) => ({
      id: conversation.id,
      title: conversation.contactName ?? t("common.noName"),
      meta: conversation.phone,
      searchText: [
        conversation.contactName ?? "",
        conversation.phone,
        conversation.lastMessage?.body ?? "",
      ].join(" "),
      conversation,
    }),
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-slot="inbox-screen">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2">
        <ConversationFilters owner={owner} onOwnerChange={handleOwnerChange} />
        {conversations && conversations.length === 100 ? (
          <p className="text-xs text-muted-foreground">{t("inbox.list.limit")}</p>
        ) : null}
      </div>

      {conversationsError ? (
        <div className="shrink-0 px-4 pt-3">
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center gap-2">
              <span>{conversationsError}</span>
              {conversations === null ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={retryConversations}
                >
                  {t("common.retry")}
                </Button>
              ) : null}
            </AlertDescription>
          </Alert>
        </div>
      ) : null}

      {conversations === null ? (
        conversationsError ? null : (
          <InboxBoardLoading label={t("inbox.list.loading")} />
        )
      ) : (
        <div
          data-has-selection={selectedId ? "true" : "false"}
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col",
            selectedId
              ? "max-md:[&>div>div>aside:first-child]:hidden"
              : "max-md:[&>div>div>section]:hidden",
          )}
        >
          <ThreeColumnBlock<InboxConversationItem>
            items={masterItems}
            status="success"
            selectedId={selectedId ?? undefined}
            onSelect={(item) => handleSelectConversation(item.id)}
            listTitle={t("inbox.list.title")}
            listCount={conversations.length}
            listCountLabel={t("inbox.list.openCount", {
              count: String(conversations.length),
            })}
            getRowAccent={(item) =>
              item.conversation.owner === "handoff_requested"
                ? "warning"
                : "none"
            }
            onClearListFilter={owner ? () => handleOwnerChange("") : undefined}
            resourcesCollapsed={contextCollapsed}
            renderCollapsedResources={() => (
              <button
                type="button"
                onClick={() => setContextCollapsed(false)}
                aria-label={t("inbox.context.show")}
                title={t("inbox.context.show")}
                className="grid size-9 place-items-center rounded-md text-secondary-text outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <PanelRightOpen aria-hidden="true" className="size-4" />
              </button>
            )}
            messages={{
              searchPlaceholder: t("inbox.search.placeholder"),
              searchLabel: t("inbox.search.label"),
              emptyResultsTitle: t("inbox.search.emptyTitle"),
              emptyResultsDescription: t("inbox.search.emptyDescription"),
              clearSearch: t("inbox.search.clear"),
              emptyListTitle: t("inbox.list.emptyTitle"),
              emptyListDescription: owner
                ? t("inbox.list.emptyFiltered")
                : t("inbox.list.empty"),
              clearFilters: t("inbox.list.clearFilter"),
              selectItem: t("inbox.empty.selectConversationTitle"),
              selectItemDescription: t("inbox.empty.selectConversation"),
            }}
            renderItem={(item) => <ConversationRow item={item} />}
            renderDetail={(item) => {
              const currentDetail =
                activeDetail && activeDetail.conversation.id === item.id
                  ? activeDetail
                  : null;
              return (
                <ConversationThread
                  key={item.id}
                  detail={currentDetail}
                  lead={activeDetail?.conversation.id === item.id ? activeLead : null}
                  loading={!currentDetail && !detailError}
                  error={detailError}
                  onRetry={() => loadDetail()}
                  onRefresh={refreshThread}
                  onBack={handleBackToList}
                  onOpenContext={handleContextToggle}
                />
              );
            }}
            renderResources={() => (
              <div
                role="complementary"
                aria-label={t("inbox.context")}
                className="grid content-start gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">{t("inbox.context")}</h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setContextCollapsed(true)}
                  >
                    {t("inbox.context.hide")}
                  </Button>
                </div>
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
                  <p className="text-sm text-muted-foreground">
                    {t("inbox.empty.selectContext")}
                  </p>
                )}
              </div>
            )}
          />
        </div>
      )}

      {contextOpen && activeDetail ? (
        <dialog
          ref={dialogRef}
          className="fixed inset-0 m-auto max-h-[85svh] w-[min(92vw,28rem)] overflow-auto rounded-xl border border-border bg-card p-4 text-foreground shadow-xl backdrop:bg-foreground/40"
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
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">{t("inbox.context")}</h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-label={t("inbox.closeContext")}
              onClick={closeContext}
            >
              {t("common.close")}
            </Button>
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
  );
}
