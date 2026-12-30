"use client";

import { startTransition, useCallback, useEffect, useOptimistic, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { PageLayout } from "@/components/acme/page";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, formatNumber, intentLabel, LEAD_STATUS_OPTIONS } from "@/lib/format";
import { formatLeadPayload, inboxHref } from "@/lib/inbox";
import { applyOptimisticLeadUpdate } from "@/lib/lead-optimistic";
import type { Translator } from "@/lib/i18n";
import type { ConversationListItem, Lead } from "@/lib/types";

function leadName(lead: Lead, t: Translator): string {
  return lead.contactName ?? lead.phone ?? t("common.noName");
}

export function LeadsScreen() {
  const { locale, t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const router = useRouter();
  const tenantTimezone = useTenantTimezone();

  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationListItem[] | null>(null);
  const [conversationsError, setConversationsError] = useState(false);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [proposeLeadId, setProposeLeadId] = useState<string | null>(null);
  const [proposedTime, setProposedTime] = useState("");
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [optimisticLeads, addOptimisticLead] = useOptimistic(
    leads ?? [],
    applyOptimisticLeadUpdate,
  );
  const displayLeads = leads ? optimisticLeads : null;
  const pendingLeadIdRef = useRef<string | null>(null);
  const leadsSeq = useRef(0);
  const conversationsSeq = useRef(0);

  const loadLeads = useCallback((): Promise<void> => {
    const seq = ++leadsSeq.current;
    return api<{ leads: Lead[] }>("leads")
      .then((data) => {
        if (seq !== leadsSeq.current) return;
        setLeads(data.leads);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== leadsSeq.current) return;
        const fallback = tRef.current("inbox.error.leads");
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        if (seq === leadsSeq.current) setLoading(false);
      });
  }, []);

  const loadConversations = useCallback(() => {
    const seq = ++conversationsSeq.current;
    api<{ conversations: ConversationListItem[] }>("conversations")
      .then((data) => {
        if (seq !== conversationsSeq.current) return;
        setConversations(data.conversations);
        setConversationsError(false);
      })
      .catch(() => {
        if (seq !== conversationsSeq.current) return;
        setConversations(null);
        setConversationsError(true);
      });
  }, []);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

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

  const selectedLead =
    displayLeads?.find((lead) => lead.id === selectedLeadId) ?? null;

  function retryLeads() {
    setLoading(true);
    loadLeads();
  }

  function retryConversations() {
    setConversationsError(false);
    setConversations(null);
    loadConversations();
  }

  function changeStatus(leadId: string, status: string) {
    if (pendingLeadIdRef.current !== null) return;
    pendingLeadIdRef.current = leadId;
    setPendingLeadId(leadId);
    setActionError(null);
    setNotice(null);
    startTransition(async () => {
      addOptimisticLead({ leadId, status });
      try {
        await api(`leads/${leadId}`, { method: "PATCH", body: { status } });
        await loadLeads();
        setNotice(t("context.notice.updated"));
      } catch (cause) {
        const fallback = t("context.error.status");
        setActionError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      } finally {
        pendingLeadIdRef.current = null;
        setPendingLeadId(null);
      }
    });
  }

  function performAction(
    leadId: string,
    action: "confirm" | "propose_time" | "decline",
    time?: string,
  ) {
    if (pendingLeadIdRef.current !== null) return;
    pendingLeadIdRef.current = leadId;
    setPendingLeadId(leadId);
    setActionError(null);
    setNotice(null);
    startTransition(async () => {
      addOptimisticLead({
        leadId,
        action,
        ...(time ? { proposedTime: time } : {}),
      });
      try {
        await api(`leads/${leadId}`, {
          method: "PATCH",
          body: { action, ...(time ? { proposedTime: time } : {}) },
        });
        await loadLeads();
        setProposeLeadId(null);
        setProposedTime("");
        setNotice(t("context.notice.updated"));
      } catch (cause) {
        const fallback = t("context.error.status");
        setActionError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      } finally {
        pendingLeadIdRef.current = null;
        setPendingLeadId(null);
      }
    });
  }

  function isComplete(lead: Lead): boolean {
    if (typeof lead.complete === "boolean") return lead.complete;
    return Boolean(
      lead.payload.date &&
        lead.payload.time &&
        lead.payload.partySize &&
        (lead.contactName || lead.payload.name),
    );
  }

  function matchingConversation(lead: Lead): ConversationListItem | undefined {
    return conversations?.find((conversation) => conversation.phone === lead.phone);
  }

  function openLead(lead: Lead) {
    const conversation = matchingConversation(lead);
    if (conversation) {
      router.push(inboxHref({ conversationId: conversation.id }), { scroll: false });
    } else {
      setSelectedLeadId(lead.id);
    }
  }

  const leadsDescription = displayLeads
    ? displayLeads.length === 1
      ? t("clients.countOne", { count: formatNumber(displayLeads.length, locale) })
      : t("clients.countMany", { count: formatNumber(displayLeads.length, locale) })
    : "—";

  return (
    <PageLayout
      title={t("clients.title")}
      description={leadsDescription}
      actions={
        <div className="flex items-center gap-1" role="tablist" aria-label={t("clients.viewsAria")}>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "list"}
            className={`chip${viewMode === "list" ? " active" : ""}`}
            onClick={() => setViewMode("list")}
          >
            {t("clients.view.list")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "board"}
            className={`chip${viewMode === "board" ? " active" : ""}`}
            onClick={() => setViewMode("board")}
          >
            {t("clients.view.board")}
          </button>
        </div>
      }
      contentClassName="gap-4"
    >
    <section className="clients-view" aria-label={t("clients.aria")}>
      {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      {error ? <ErrorState message={error} onRetry={retryLeads} /> : null}

      {loading && !leads ? <LoadingState label={t("clients.loading")} /> : null}

      {displayLeads && displayLeads.length === 0 ? (
        <EmptyState description={t("clients.empty")} />
      ) : null}

      {displayLeads && displayLeads.length > 0 && viewMode === "board" ? (
        <div className="clients-board" role="tabpanel" aria-label={t("clients.view.board")}>
          {LEAD_STATUS_OPTIONS.map((option) => {
            const column = displayLeads.filter((lead) => lead.status === option.value);
            return (
              <section className="client-column" key={option.value} aria-label={t(option.labelKey)}>
                <h2 className="section-title flush">
                  {t(option.labelKey)} · {formatNumber(column.length, locale)}
                </h2>
                <ul className="clients-list">
                  {column.map((lead) => (
                    <li className="client-card" key={lead.id}>
                      <strong>{leadName(lead, t)}</strong>
                      <span className="meta">
                        {lead.reservation?.date ?? String(lead.payload.date ?? "—")}
                        {lead.reservation?.time ?? (lead.payload.time ? ` ${String(lead.payload.time)}` : "")}
                      </span>
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => setSelectedLeadId(lead.id)}
                      >
                        {t("clients.viewDetail")}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}

      {displayLeads && displayLeads.length > 0 && viewMode === "list" ? (
        <div className="clients-layout" data-has-detail={selectedLead ? "true" : "false"}>
          <div className="clients-list-column">
          {displayLeads.some(isComplete) ? (
            <section aria-label={t("clients.completeRequests")}>
              <h2 className="section-title flush">{t("clients.completeRequests")}</h2>
              <ul className="clients-list">
            {displayLeads.filter(isComplete).map((lead) => {
              const name = leadName(lead, t);
              const hasConversation = Boolean(matchingConversation(lead));
              const intent =
                typeof lead.payload.intent === "string"
                  ? intentLabel(lead.payload.intent, t)
                  : t("clients.defaultIntent");
              return (
                <li className="client-card" key={lead.id}>
                  <div className="client-card-main">
                    <button
                      type="button"
                      className="btn-link client-open"
                      aria-label={
                        hasConversation
                          ? t("clients.openConversationAria", { name })
                          : t("clients.viewAria", { name })
                      }
                      onClick={() => openLead(lead)}
                    >
                      {name}
                    </button>
                    <span className="meta">{lead.phone}</span>
                    <span className="meta">
                      {formatDateTime(lead.createdAt, tenantTimezone, locale)} · {intent}
                    </span>
                  </div>
                  <select
                    className="select select-status"
                    aria-label={t("clients.statusAria", { name })}
                    value={lead.status}
                    disabled={pendingLeadId !== null}
                    onChange={(event) => changeStatus(lead.id, event.target.value)}
                  >
                    {LEAD_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>
            </section>
          ) : null}
          {displayLeads.some((lead) => !isComplete(lead)) ? (
            <section aria-label={t("clients.incompleteRequests")}>
              <h2 className="section-title flush">{t("clients.incompleteRequests")}</h2>
              <ul className="clients-list clients-list-incomplete">
                {displayLeads.filter((lead) => !isComplete(lead)).map((lead) => {
                  const name = leadName(lead, t);
                  const hasConversation = Boolean(matchingConversation(lead));
                  const intent =
                    typeof lead.payload.intent === "string"
                      ? intentLabel(lead.payload.intent, t)
                      : t("clients.defaultIntent");
                  return (
                    <li className="client-card" key={lead.id}>
                      <div className="client-card-main">
                        <button
                          type="button"
                          className="btn-link client-open"
                          aria-label={
                            hasConversation
                              ? t("clients.openConversationAria", { name })
                              : t("clients.viewAria", { name })
                          }
                          onClick={() => openLead(lead)}
                        >
                          {name}
                        </button>
                        <span className="meta">{lead.phone}</span>
                        <span className="meta">
                          {formatDateTime(lead.createdAt, tenantTimezone, locale)} · {intent} ·{" "}
                          {t("clients.incompleteBadge")}
                        </span>
                      </div>
                      <select
                        className="select select-status"
                        aria-label={t("clients.statusAria", { name })}
                        value={lead.status}
                        disabled={pendingLeadId !== null}
                        onChange={(event) => changeStatus(lead.id, event.target.value)}
                      >
                        {LEAD_STATUS_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.labelKey)}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
          </div>

          <aside className="client-detail" aria-label={t("clients.detailAria")}>
            {selectedLead ? (
              <div className="stack">
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => setSelectedLeadId(null)}
                >
                  {t("clients.back")}
                </button>
                <div>
                  <h2 className="section-title flush">{leadName(selectedLead, t)}</h2>
                  <p className="meta mt-4">{selectedLead.phone}</p>
                </div>
                <div className="field">
                  <label className="label" htmlFor="client-detail-status">
                    {t("context.statusAria")}
                  </label>
                  <select
                    id="client-detail-status"
                    className="select select-status"
                    value={selectedLead.status}
                    disabled={pendingLeadId !== null}
                    onChange={(event) => changeStatus(selectedLead.id, event.target.value)}
                  >
                    {LEAD_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>
                <dl className="context-facts context-facts-compact">
                  {formatLeadPayload(selectedLead.payload, t).map((field) => (
                    <div key={field.label}>
                      <dt>{field.label}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
                {selectedLead.reservation ? (
                  <section className="stack" aria-label={t("clients.reservation.title")}>
                    <h3 className="context-title">{t("clients.reservation.title")}</h3>
                    <dl className="context-facts context-facts-compact">
                      <div><dt>{t("clients.reservation.date")}</dt><dd>{selectedLead.reservation.date ?? "—"}</dd></div>
                      <div><dt>{t("clients.reservation.time")}</dt><dd>{selectedLead.reservation.time ?? "—"}</dd></div>
                      <div><dt>{t("clients.reservation.partySize")}</dt><dd>{selectedLead.reservation.partySize ?? "—"}</dd></div>
                      {selectedLead.reservation.area ? <div><dt>{t("clients.reservation.area")}</dt><dd>{selectedLead.reservation.area}</dd></div> : null}
                      {selectedLead.reservation.notes ? <div><dt>{t("clients.reservation.notes")}</dt><dd>{selectedLead.reservation.notes}</dd></div> : null}
                      {selectedLead.reservation.proposedTime ? <div><dt>{t("clients.reservation.proposedTime")}</dt><dd>{selectedLead.reservation.proposedTime}</dd></div> : null}
                    </dl>
                    <div className="row action-row">
                      <button type="button" className="btn btn-primary" disabled={pendingLeadId !== null} onClick={() => void performAction(selectedLead.id, "confirm")}>
                        {t("clients.action.confirm")}
                      </button>
                      <button type="button" className="btn btn-secondary" disabled={pendingLeadId !== null} onClick={() => { setProposeLeadId(selectedLead.id); setProposedTime(""); }}>
                        {t("clients.action.proposeTime")}
                      </button>
                      <button type="button" className="btn-link" disabled={pendingLeadId !== null} onClick={() => void performAction(selectedLead.id, "decline")}>
                        {t("clients.action.decline")}
                      </button>
                    </div>
                    {proposeLeadId === selectedLead.id ? (
                      <div className="row">
                        <label className="label" htmlFor="proposed-time">{t("clients.reservation.proposedTime")}</label>
                        <input id="proposed-time" className="input" type="time" value={proposedTime} onChange={(event) => setProposedTime(event.target.value)} />
                        <button type="button" className="btn btn-primary" disabled={!proposedTime || pendingLeadId !== null} onClick={() => void performAction(selectedLead.id, "propose_time", proposedTime)}>
                          {t("clients.action.sendProposal")}
                        </button>
                      </div>
                    ) : null}
                    {selectedLead.statusHistory?.length ? (
                      <p className="meta flush">
                        {t("clients.history.count", { count: selectedLead.statusHistory.length })}
                      </p>
                    ) : null}
                  </section>
                ) : null}
                {conversationsError ? (
                  <ErrorState
                    message={t("inbox.error.conversations")}
                    onRetry={retryConversations}
                  />
                ) : conversations === null ? (
                  <LoadingState label={t("inbox.list.loading")} />
                ) : !matchingConversation(selectedLead) ? (
                  <p className="muted flush">{t("clients.noConversation")}</p>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openLead(selectedLead)}
                  >
                    {t("clients.openConversation")}
                  </button>
                )}
              </div>
            ) : (
              <p className="empty flush">{t("clients.selectPrompt")}</p>
            )}
          </aside>
        </div>
      ) : null}
    </section>
    </PageLayout>
  );
}
