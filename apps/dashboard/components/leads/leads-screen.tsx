"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { OperationalStatusBadge, OwnershipIndicator } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { ApiError, api, messageFromBody } from "@/lib/api";
import {
  formatDateTime,
  formatNumber,
  intentLabel,
  LEAD_STATUS_LABEL_KEYS,
  LEAD_STATUS_OPTIONS,
  ownerLabel,
} from "@/lib/format";
import { formatLeadPayload, inboxHref, isReservationLead, reservationFieldsForLead } from "@/lib/inbox";
import {
  EMPTY_LEAD_FILTERS,
  filterLeads,
  isLeadFilterActive,
  type LeadCompletenessFilter,
  type LeadFilters,
  type LeadStatusFilter,
} from "@/lib/lead-filters";
import { applyOptimisticLeadUpdate } from "@/lib/lead-optimistic";
import { ownershipKindForOwner, type OperationalTone } from "@/lib/status";
import type { Translator } from "@/lib/i18n";
import type { ConversationListItem, Lead } from "@/lib/types";

const LIFECYCLE_TONE: Record<string, OperationalTone> = {
  new: "info",
  contacted: "warning",
  converted: "success",
  lost: "neutral",
};

type LeadRequestState = {
  label: string;
  tone: OperationalTone;
  banner: string;
  bannerTone: "warning" | "success" | "neutral";
};

function leadName(lead: Lead, t: Translator): string {
  return lead.contactName ?? lead.phone ?? t("common.noName");
}

function requestStateFor(lead: Lead, t: Translator): LeadRequestState {
  const booking = lead.payload.intent === "booking_request";
  if (lead.status === "converted") {
    return {
      label: t("clients.request.confirmed"),
      tone: "success",
      banner: booking
        ? t("clients.request.confirmedLong")
        : t("clients.request.general"),
      bannerTone: booking ? "success" : "neutral",
    };
  }
  if (lead.status === "lost") {
    return {
      label: t("clients.request.closed"),
      tone: "neutral",
      banner: t("clients.request.lostLong"),
      bannerTone: "neutral",
    };
  }
  if (lead.status === "contacted") {
    return {
      label: t("clients.request.followingUp"),
      tone: "info",
      banner: booking
        ? t("clients.request.received")
        : t("clients.request.general"),
      bannerTone: booking ? "warning" : "neutral",
    };
  }
  if (!booking) {
    return {
      label: t("clients.request.general"),
      tone: "neutral",
      banner: t("clients.request.general"),
      bannerTone: "neutral",
    };
  }
  return {
    label: t("clients.request.toConfirm"),
    tone: "warning",
    banner: t("clients.request.received"),
    bannerTone: "warning",
  };
}

function leadStatusText(lead: Lead, t: Translator): string {
  const key = LEAD_STATUS_LABEL_KEYS[lead.status];
  return key ? t(key) : lead.status;
}

function leadSchedule(lead: Lead): { date: string; time: string } {
  const date =
    lead.reservation?.date ??
    (typeof lead.payload.date === "string" ? lead.payload.date : null);
  const time =
    lead.reservation?.time ??
    (typeof lead.payload.time === "string" ? lead.payload.time : null);
  return { date: date ?? "—", time: time ?? "" };
}

function LeadBadges({
  lead,
  complete,
  attention,
  request,
  showLifecycle = false,
}: {
  lead: Lead;
  complete: boolean;
  attention: boolean;
  request: LeadRequestState;
  showLifecycle?: boolean;
}) {
  const { t } = useI18n();
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {complete ? (
        <OperationalStatusBadge tone="success">
          {t("clients.completeBadge")}
        </OperationalStatusBadge>
      ) : (
        <>
          <OperationalStatusBadge tone="neutral">
            {t("clients.incompleteLabel")}
          </OperationalStatusBadge>
          <OperationalStatusBadge tone="warning">
            {t("clients.incompleteBadge")}
          </OperationalStatusBadge>
        </>
      )}
      {showLifecycle ? (
        <OperationalStatusBadge
          tone={LIFECYCLE_TONE[lead.status] ?? "neutral"}
        >
          {leadStatusText(lead, t)}
        </OperationalStatusBadge>
      ) : null}
      <OperationalStatusBadge tone={request.tone}>
        {request.label}
      </OperationalStatusBadge>
      {attention ? (
        <OperationalStatusBadge tone="warning">
          {t("clients.attentionBadge")}
        </OperationalStatusBadge>
      ) : null}
    </span>
  );
}

function LeadsListLoading() {
  const { t } = useI18n();
  return (
    <div role="status" aria-busy="true" className="grid gap-3">
      <p className="text-sm text-muted-foreground">{t("clients.loading")}</p>
      <div className="grid gap-2" aria-hidden="true">
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="grid gap-2 rounded-md border border-border-subtle bg-card p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-8 w-28" />
            </div>
            <Skeleton className="h-3 w-2/3" />
            <div className="flex gap-2">
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-5 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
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
  const [filters, setFilters] = useState<LeadFilters>({ ...EMPTY_LEAD_FILTERS });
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

  const filteredLeads = displayLeads
    ? filterLeads(displayLeads, filters, {
        isComplete,
        intentLabelFor: (intent) => intentLabel(intent, t),
      })
    : null;
  const filtersActive = isLeadFilterActive(filters);
  const leadsDescription = displayLeads
    ? filtersActive && filteredLeads
      ? t("clients.filteredCount", {
          shown: formatNumber(filteredLeads.length, locale),
          total: formatNumber(displayLeads.length, locale),
        })
      : displayLeads.length === 1
        ? t("clients.countOne", { count: formatNumber(displayLeads.length, locale) })
        : t("clients.countMany", { count: formatNumber(displayLeads.length, locale) })
    : "—";

  function resetLeadFilters() {
    setFilters({ ...EMPTY_LEAD_FILTERS });
  }

  const selectedRequest = selectedLead ? requestStateFor(selectedLead, t) : null;
  const selectedComplete = selectedLead ? isComplete(selectedLead) : false;
  const selectedConversation = selectedLead
    ? matchingConversation(selectedLead)
    : undefined;
  const selectedConversationAttention =
    selectedConversation?.owner === "handoff_requested";
  const selectedIsBooking = selectedLead ? isReservationLead(selectedLead) : false;
  const selectedReservationRows = selectedLead && selectedIsBooking
    ? [
        ...reservationFieldsForLead(selectedLead, t),
        ...(selectedLead.reservation?.proposedTime
          ? [
              {
                label: t("clients.reservation.proposedTime"),
                value: selectedLead.reservation.proposedTime,
              },
            ]
          : []),
      ]
    : [];
  const selectedPayloadRows = selectedLead
    ? formatLeadPayload(selectedLead.payload, t)
    : [];
  const selectedReservationLabels = new Set(
    selectedReservationRows.map((row) => row.label),
  );
  const selectedExtraPayloadRows = selectedIsBooking
    ? selectedPayloadRows.filter((row) => !selectedReservationLabels.has(row.label))
    : selectedPayloadRows;
  const canActOnReservation = selectedLead !== null && selectedIsBooking;

  return (
    <div
      className="flex min-w-0 flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden"
      data-slot="leads-screen"
    >
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 lg:min-h-0 lg:flex-1",
          viewMode === "list"
            ? "lg:grid-cols-[28rem_minmax(0,1fr)]"
            : "lg:grid-cols-[minmax(0,1fr)_22rem]",
        )}
      >
        <section
          aria-label={t("clients.aria")}
          className="flex min-w-0 flex-col border-border-strong bg-inset max-lg:border-b lg:min-h-0 lg:border-r"
          data-slot="leads-list-panel"
        >
          <header className="flex shrink-0 flex-col gap-3 border-b border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="text-base font-semibold text-foreground">
                  {t("clients.title")}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {leadsDescription}
                </span>
              </div>
              <div
                className="flex items-center gap-1 rounded-md border border-border bg-card p-0.5"
                role="tablist"
                aria-label={t("clients.viewsAria")}
              >
                {(
                  [
                    { id: "list", label: t("clients.view.list") },
                    { id: "board", label: t("clients.view.board") },
                  ] as const
                ).map((tab) => {
                  const active = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={cn(
                        "inline-flex items-center rounded px-2.5 py-1 text-xs font-medium transition-colors motion-reduce:transition-none",
                        active
                          ? "bg-brand-soft text-foreground"
                          : "text-secondary-text hover:bg-hover hover:text-foreground",
                      )}
                      onClick={() => setViewMode(tab.id)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {displayLeads && displayLeads.length > 0 ? (
              <div
                role="group"
                aria-label={t("clients.filters.aria")}
                className="grid gap-2 rounded-lg border border-border bg-card p-2.5"
              >
                <div className="grid gap-1">
                  <Label
                    htmlFor="clients-filter-query"
                    className="text-[11px] text-muted-foreground"
                  >
                    {t("clients.filters.searchLabel")}
                  </Label>
                  <Input
                    id="clients-filter-query"
                    type="search"
                    className="h-8"
                    value={filters.query}
                    placeholder={t("clients.filters.searchPlaceholder")}
                    onChange={(event) =>
                      setFilters((previous) => ({
                        ...previous,
                        query: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid min-w-0 gap-1">
                    <Label
                      htmlFor="clients-filter-status"
                      className="text-[11px] text-muted-foreground"
                    >
                      {t("clients.filters.statusLabel")}
                    </Label>
                    <SelectField
                      id="clients-filter-status"
                      className="h-8 min-w-0"
                      value={filters.status}
                      options={[
                        { value: "all", label: t("clients.filters.allStatuses") },
                        ...LEAD_STATUS_OPTIONS.map((option) => ({
                          value: option.value,
                          label: t(option.labelKey),
                        })),
                      ]}
                      onValueChange={(value) =>
                        setFilters((previous) => ({
                          ...previous,
                          status: value as LeadStatusFilter,
                        }))
                      }
                    />
                  </div>
                  <div className="grid min-w-0 gap-1">
                    <Label
                      htmlFor="clients-filter-completeness"
                      className="text-[11px] text-muted-foreground"
                    >
                      {t("clients.filters.completenessLabel")}
                    </Label>
                    <SelectField
                      id="clients-filter-completeness"
                      className="h-8 min-w-0"
                      value={filters.completeness}
                      options={[
                        { value: "all", label: t("clients.filters.completenessAll") },
                        {
                          value: "complete",
                          label: t("clients.filters.completenessComplete"),
                        },
                        {
                          value: "incomplete",
                          label: t("clients.filters.completenessIncomplete"),
                        },
                      ]}
                      onValueChange={(value) =>
                        setFilters((previous) => ({
                          ...previous,
                          completeness: value as LeadCompletenessFilter,
                        }))
                      }
                    />
                  </div>
                </div>
                {filtersActive ? (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs"
                      onClick={resetLeadFilters}
                    >
                      {t("clients.filters.reset")}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </header>

          {error ? (
            <div className="shrink-0 p-3">
              <ErrorState message={error} onRetry={retryLeads} />
            </div>
          ) : null}

          {viewMode === "board" && displayLeads && filteredLeads && filteredLeads.length > 0 ? (
            <div
              className="flex gap-2 overflow-x-auto p-3 lg:min-h-0 lg:flex-1"
              role="tabpanel"
              aria-label={t("clients.view.board")}
              data-slot="leads-board"
            >
              {LEAD_STATUS_OPTIONS.map((option) => {
                const column = filteredLeads.filter((lead) => lead.status === option.value);
                return (
                  <section
                    className="flex min-w-[9.5rem] flex-1 flex-col rounded-lg border border-border bg-card lg:min-h-0"
                    key={option.value}
                    aria-label={t(option.labelKey)}
                  >
                    <h2 className="shrink-0 border-b border-border px-3 py-2 text-sm font-semibold">
                      {t(option.labelKey)} · {formatNumber(column.length, locale)}
                    </h2>
                    <div className="grid content-start gap-2 overflow-y-auto p-2 lg:min-h-0 lg:flex-1">
                      {column.map((lead) => {
                        const complete = isComplete(lead);
                        const request = requestStateFor(lead, t);
                        const attention =
                          matchingConversation(lead)?.owner === "handoff_requested";
                        return (
                          <button
                            key={lead.id}
                            type="button"
                            data-selected={selectedLeadId === lead.id ? "true" : undefined}
                            onClick={() => setSelectedLeadId(lead.id)}
                            className={cn(
                              "grid w-full gap-1.5 rounded-md border p-2.5 text-left transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                              selectedLeadId === lead.id
                                ? "border-brand-soft-border bg-brand-soft"
                                : "border-border bg-card",
                            )}
                          >
                            <strong className="break-words text-sm font-medium text-foreground">
                              {leadName(lead, t)}
                            </strong>
                            <span className="text-xs text-muted-foreground">
                              {lead.phone}
                            </span>
                            <span className="text-xs tabular-nums text-secondary-text">
                              {(() => {
                                const schedule = leadSchedule(lead);
                                return `${schedule.date}${schedule.time ? ` ${schedule.time}` : ""}`;
                              })()}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {typeof lead.payload.intent === "string"
                                ? intentLabel(lead.payload.intent, t)
                                : t("clients.defaultIntent")}{" "}
                              · {formatDateTime(lead.createdAt, tenantTimezone, locale)}
                            </span>
                            <LeadBadges
                              lead={lead}
                              complete={complete}
                              attention={attention}
                              request={request}
                              showLifecycle
                            />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : null}

          {viewMode === "list" && displayLeads && filteredLeads && filteredLeads.length > 0 ? (
            <div
              className="overflow-y-auto p-3 lg:min-h-0 lg:flex-1"
              role="tabpanel"
              aria-label={t("clients.view.list")}
              data-slot="leads-list"
            >
              {filteredLeads.some(isComplete) ? (
                <section
                  className="grid gap-2"
                  aria-label={t("clients.completeRequests")}
                >
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-secondary-text">
                      {t("clients.completeRequests")}
                    </h2>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatNumber(filteredLeads.filter(isComplete).length, locale)}
                    </span>
                  </div>
                  <ul className="grid gap-1">
                    {filteredLeads.filter(isComplete).map((lead) => {
                      const name = leadName(lead, t);
                      const complete = isComplete(lead);
                      const request = requestStateFor(lead, t);
                      const attention =
                        matchingConversation(lead)?.owner === "handoff_requested";
                      const hasConversation = Boolean(matchingConversation(lead));
                      const intent =
                        typeof lead.payload.intent === "string"
                          ? intentLabel(lead.payload.intent, t)
                          : t("clients.defaultIntent");
                      const statusLabel = t("clients.statusAria", { name });
                      const statusId = `client-status-${lead.id}`;
                      const isSelected = selectedLeadId === lead.id;
                      return (
                        <li
                          key={lead.id}
                          data-selected={isSelected ? "true" : undefined}
                          className={cn(
                            "grid gap-2 rounded-md border-l-[3px] p-3 transition-colors",
                            isSelected
                              ? "border-l-primary bg-brand-soft"
                              : "border-l-transparent hover:bg-hover",
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="grid min-w-0 gap-1">
                              <Button
                                type="button"
                                variant="link"
                                size="sm"
                                className="h-auto w-fit justify-start p-0 text-sm font-medium text-foreground"
                                aria-label={
                                  hasConversation
                                    ? t("clients.openConversationAria", { name })
                                    : t("clients.viewAria", { name })
                                }
                                onClick={() => openLead(lead)}
                              >
                                {name}
                              </Button>
                              <span className="text-xs text-muted-foreground">
                                {lead.phone}
                              </span>
                              <span className="text-xs text-secondary-text">
                                {formatDateTime(lead.createdAt, tenantTimezone, locale)} ·{" "}
                                {intent}
                              </span>
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={statusId} className="sr-only">
                                {statusLabel}
                              </Label>
                              <SelectField
                                id={statusId}
                                className="h-8 w-auto min-w-28"
                                value={lead.status}
                                disabled={pendingLeadId !== null}
                                options={LEAD_STATUS_OPTIONS.map((option) => ({
                                  value: option.value,
                                  label: t(option.labelKey),
                                }))}
                                onValueChange={(value) =>
                                  changeStatus(lead.id, value)
                                }
                              />
                            </div>
                          </div>
                          <LeadBadges
                            lead={lead}
                            complete={complete}
                            attention={attention}
                            request={request}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
              {filteredLeads.some((lead) => !isComplete(lead)) ? (
                <section
                  className="mt-4 grid gap-2"
                  aria-label={t("clients.incompleteRequests")}
                >
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-secondary-text">
                      {t("clients.incompleteRequests")}
                    </h2>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatNumber(
                        filteredLeads.filter((lead) => !isComplete(lead)).length,
                        locale,
                      )}
                    </span>
                  </div>
                  <ul className="grid gap-1">
                    {filteredLeads
                      .filter((lead) => !isComplete(lead))
                      .map((lead) => {
                        const name = leadName(lead, t);
                        const request = requestStateFor(lead, t);
                        const attention =
                          matchingConversation(lead)?.owner === "handoff_requested";
                        const hasConversation = Boolean(matchingConversation(lead));
                        const intent =
                          typeof lead.payload.intent === "string"
                            ? intentLabel(lead.payload.intent, t)
                            : t("clients.defaultIntent");
                        const statusLabel = t("clients.statusAria", { name });
                        const statusId = `client-status-${lead.id}`;
                        const isSelected = selectedLeadId === lead.id;
                        return (
                          <li
                            key={lead.id}
                            data-selected={isSelected ? "true" : undefined}
                            className={cn(
                              "grid gap-2 rounded-md border-l-[3px] p-3 transition-colors",
                              isSelected
                                ? "border-l-primary bg-brand-soft"
                                : "border-l-transparent hover:bg-hover",
                            )}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="grid min-w-0 gap-1">
                                <Button
                                  type="button"
                                  variant="link"
                                  size="sm"
                                  className="h-auto w-fit justify-start p-0 text-sm font-medium text-foreground"
                                  aria-label={
                                    hasConversation
                                      ? t("clients.openConversationAria", { name })
                                      : t("clients.viewAria", { name })
                                  }
                                  onClick={() => openLead(lead)}
                                >
                                  {name}
                                </Button>
                                <span className="text-xs text-muted-foreground">
                                  {lead.phone}
                                </span>
                                <span className="text-xs text-secondary-text">
                                  {formatDateTime(
                                    lead.createdAt,
                                    tenantTimezone,
                                    locale,
                                  )}{" "}
                                  · {intent}
                                </span>
                              </div>
                              <div className="grid gap-1">
                                <Label htmlFor={statusId} className="sr-only">
                                  {statusLabel}
                                </Label>
                                <SelectField
                                  id={statusId}
                                  className="h-8 w-auto min-w-28"
                                  value={lead.status}
                                  disabled={pendingLeadId !== null}
                                  options={LEAD_STATUS_OPTIONS.map((option) => ({
                                    value: option.value,
                                    label: t(option.labelKey),
                                  }))}
                                  onValueChange={(value) =>
                                    changeStatus(lead.id, value)
                                  }
                                />
                              </div>
                            </div>
                            <LeadBadges
                              lead={lead}
                              complete={false}
                              attention={attention}
                              request={request}
                            />
                          </li>
                        );
                      })}
                  </ul>
                </section>
              ) : null}
            </div>
          ) : null}

          {!(displayLeads && filteredLeads && filteredLeads.length > 0) ? (
            <div
              className="overflow-y-auto p-3 lg:min-h-0 lg:flex-1"
              data-slot="leads-list-states"
            >
              {loading && !leads ? <LeadsListLoading /> : null}

              {displayLeads && displayLeads.length === 0 ? (
                <EmptyState description={t("clients.empty")} />
              ) : null}

              {displayLeads &&
              displayLeads.length > 0 &&
              filteredLeads &&
              filteredLeads.length === 0 ? (
                <div className="grid gap-3 rounded-lg border border-dashed border-border-subtle bg-card p-5 text-center">
                  <p className="text-sm text-muted-foreground">
                    {t("clients.filters.emptyFiltered")}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mx-auto w-fit"
                    onClick={resetLeadFilters}
                  >
                    {t("clients.filters.reset")}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        <aside
          className="flex min-w-0 flex-col bg-card lg:min-h-0 lg:overflow-y-auto"
          aria-label={t("clients.detailAria")}
          data-slot="leads-detail-panel"
        >
          <div className="grid content-start gap-4 p-4 md:p-5">
            {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
            {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

            {selectedLead && selectedRequest ? (
              <div className="grid gap-4">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto w-fit p-0 text-xs"
                  onClick={() => setSelectedLeadId(null)}
                >
                  {t("clients.back")}
                </Button>

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="grid min-w-0 gap-1">
                    <h2 className="break-words text-lg font-semibold">
                      {leadName(selectedLead, t)}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {selectedLead.phone}
                    </p>
                  </div>
                  <LeadBadges
                    lead={selectedLead}
                    complete={selectedComplete}
                    attention={selectedConversationAttention}
                    request={selectedRequest}
                    showLifecycle
                  />
                </div>

                <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label
                      htmlFor="client-detail-status"
                      className="text-xs text-muted-foreground"
                    >
                      {t("context.statusAria")}
                    </Label>
                    <SelectField
                      id="client-detail-status"
                      className="w-full"
                      value={selectedLead.status}
                      disabled={pendingLeadId !== null}
                      options={LEAD_STATUS_OPTIONS.map((option) => ({
                        value: option.value,
                        label: t(option.labelKey),
                      }))}
                      onValueChange={(value) =>
                        changeStatus(selectedLead.id, value)
                      }
                    />
                  </div>
                  <div className="grid content-end gap-1.5">
                    <span className="text-xs text-muted-foreground">
                      {t("clients.detail.requestStatus")}
                    </span>
                    <div>
                      <OperationalStatusBadge tone={selectedRequest.tone}>
                        {selectedRequest.label}
                      </OperationalStatusBadge>
                    </div>
                  </div>
                </div>

                {selectedIsBooking ? (
                  <section
                    className={cn(
                      "grid gap-3 rounded-lg border p-4",
                      selectedRequest.bannerTone === "success"
                        ? "border-success-border bg-card"
                        : selectedRequest.bannerTone === "warning"
                          ? "border-warning-border bg-card"
                          : "border-border bg-inset",
                    )}
                    aria-label={t("clients.reservation.title")}
                    data-slot="lead-reservation"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold">
                        {t("clients.reservation.panelTitle")}
                      </h3>
                    </div>
                    <p
                      className={cn(
                        "rounded-md border px-3 py-2 text-sm font-medium text-foreground",
                        selectedRequest.bannerTone === "success"
                          ? "border-success-border bg-success-soft"
                          : selectedRequest.bannerTone === "warning"
                            ? "border-warning-border bg-warning-soft"
                            : "border-border bg-card",
                      )}
                    >
                      {selectedRequest.banner}
                    </p>
                    {selectedReservationRows.length > 0 ? (
                      <dl className="grid gap-2 text-sm sm:grid-cols-2">
                        {selectedReservationRows.map((field, index) => (
                          <div key={`${field.label}-${index}`} className="min-w-0">
                            <dt className="text-xs text-muted-foreground">
                              {field.label}
                            </dt>
                            <dd className="break-words">{field.value}</dd>
                          </div>
                        ))}
                        {selectedExtraPayloadRows.map((field, index) => (
                          <div
                            key={`extra-${field.label}-${index}`}
                            className="min-w-0"
                          >
                            <dt className="text-xs text-muted-foreground">
                              {field.label}
                            </dt>
                            <dd className="break-words">{field.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                    {canActOnReservation ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            disabled={pendingLeadId !== null}
                            onClick={() =>
                              void performAction(selectedLead.id, "confirm")
                            }
                          >
                            {t("clients.action.confirm")}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={pendingLeadId !== null}
                            onClick={() => {
                              setProposeLeadId(selectedLead.id);
                              setProposedTime("");
                            }}
                          >
                            {t("clients.action.proposeTime")}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-destructive-soft hover:text-destructive"
                            disabled={pendingLeadId !== null}
                            onClick={() =>
                              void performAction(selectedLead.id, "decline")
                            }
                          >
                            {t("clients.action.decline")}
                          </Button>
                        </div>
                        {proposeLeadId === selectedLead.id ? (
                          <div className="flex flex-wrap items-end gap-2">
                            <div className="grid gap-1.5">
                              <Label htmlFor="proposed-time">
                                {t("clients.reservation.proposedTime")}
                              </Label>
                              <Input
                                id="proposed-time"
                                type="time"
                                value={proposedTime}
                                onChange={(event) =>
                                  setProposedTime(event.target.value)
                                }
                              />
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              disabled={!proposedTime || pendingLeadId !== null}
                              onClick={() =>
                                void performAction(
                                  selectedLead.id,
                                  "propose_time",
                                  proposedTime,
                                )
                              }
                            >
                              {t("clients.action.sendProposal")}
                            </Button>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    {selectedLead.statusHistory?.length ? (
                      <p className="text-xs text-muted-foreground">
                        {t("clients.history.count", {
                          count: selectedLead.statusHistory.length,
                        })}
                      </p>
                    ) : null}
                  </section>
                ) : (
                  <section className="grid gap-2 border-t border-border pt-4">
                    <h3 className="text-sm font-semibold">
                      {t("clients.captured.title")}
                    </h3>
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      {formatLeadPayload(selectedLead.payload, t).map((field) => (
                        <div key={field.label} className="min-w-0">
                          <dt className="text-xs text-muted-foreground">
                            {field.label}
                          </dt>
                          <dd className="break-words">{field.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                <section
                  className="grid gap-2 border-t border-border pt-4"
                  aria-label={t("clients.conversation.title")}
                >
                  <h3 className="text-sm font-semibold">
                    {t("clients.conversation.title")}
                  </h3>
                  {conversationsError ? (
                    <ErrorState
                      message={t("inbox.error.conversations")}
                      onRetry={retryConversations}
                    />
                  ) : conversations === null ? (
                    <LoadingState label={t("inbox.list.loading")} />
                  ) : !selectedConversation ? (
                    <p className="text-sm text-muted-foreground">
                      {t("clients.noConversation")}
                    </p>
                  ) : (
                    <div className="grid gap-2 rounded-lg border border-border bg-inset p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <OwnershipIndicator
                          kind={ownershipKindForOwner(selectedConversation.owner)}
                        >
                          {ownerLabel(selectedConversation.owner, t)}
                        </OwnershipIndicator>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatDateTime(
                            selectedConversation.lastMessage?.createdAt ??
                              selectedConversation.lastMessageAt,
                            tenantTimezone,
                            locale,
                          )}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm text-foreground">
                        {selectedConversation.lastMessage?.body ?? "—"}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        className="w-fit"
                        onClick={() => openLead(selectedLead)}
                      >
                        {t("clients.openConversation")}
                      </Button>
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("clients.selectPrompt")}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
