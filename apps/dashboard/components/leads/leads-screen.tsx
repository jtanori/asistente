"use client";

import { startTransition, useCallback, useEffect, useOptimistic, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { PageLayout } from "@/components/acme/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, formatNumber, intentLabel, LEAD_STATUS_OPTIONS } from "@/lib/format";
import { formatLeadPayload, inboxHref } from "@/lib/inbox";
import {
  EMPTY_LEAD_FILTERS,
  filterLeads,
  isLeadFilterActive,
  type LeadCompletenessFilter,
  type LeadFilters,
  type LeadStatusFilter,
} from "@/lib/lead-filters";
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

  return (
    <PageLayout
      title={t("clients.title")}
      description={leadsDescription}
      actions={
        <div
          className="flex items-center gap-1"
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
                  "inline-flex items-center rounded-md px-3 py-1.5 text-sm transition-colors motion-reduce:transition-none",
                  active
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setViewMode(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      }
      contentClassName="gap-4"
    >
    <section className="grid min-w-0 gap-4" aria-label={t("clients.aria")}>
      {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      {error ? <ErrorState message={error} onRetry={retryLeads} /> : null}

      {loading && !leads ? <LoadingState label={t("clients.loading")} /> : null}

      {displayLeads && displayLeads.length === 0 ? (
        <EmptyState description={t("clients.empty")} />
      ) : null}

      {displayLeads && displayLeads.length > 0 ? (
        <div
          role="group"
          aria-label={t("clients.filters.aria")}
          className="grid gap-3 rounded-xl border border-border bg-background/60 p-3"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="clients-filter-query">
              {t("clients.filters.searchLabel")}
            </Label>
            <Input
              id="clients-filter-query"
              type="search"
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="clients-filter-status">
                {t("clients.filters.statusLabel")}
              </Label>
              <SelectField
                id="clients-filter-status"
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
            <div className="grid gap-1.5">
              <Label htmlFor="clients-filter-completeness">
                {t("clients.filters.completenessLabel")}
              </Label>
              <SelectField
                id="clients-filter-completeness"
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
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={resetLeadFilters}
              >
                {t("clients.filters.reset")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {displayLeads &&
      displayLeads.length > 0 &&
      filteredLeads &&
      filteredLeads.length === 0 ? (
        <div className="grid gap-3 rounded-xl border border-dashed border-border p-6 text-center">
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

      {displayLeads &&
      filteredLeads &&
      filteredLeads.length > 0 &&
      viewMode === "board" ? (
        <div
          className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"
          role="tabpanel"
          aria-label={t("clients.view.board")}
        >
          {LEAD_STATUS_OPTIONS.map((option) => {
            const column = filteredLeads.filter((lead) => lead.status === option.value);
            return (
              <section
                className="grid content-start gap-2 rounded-xl border border-border bg-background/60 p-3"
                key={option.value}
                aria-label={t(option.labelKey)}
              >
                <h2 className="text-sm font-semibold">
                  {t(option.labelKey)} · {formatNumber(column.length, locale)}
                </h2>
                <ul className="grid gap-2">
                  {column.map((lead) => (
                    <li
                      className="grid gap-1 rounded-lg border border-border bg-card p-2"
                      key={lead.id}
                    >
                      <strong className="break-words text-sm">
                        {leadName(lead, t)}
                      </strong>
                      <span className="text-xs text-muted-foreground">
                        {lead.reservation?.date ?? String(lead.payload.date ?? "—")}
                        {lead.reservation?.time ??
                          (lead.payload.time ? ` ${String(lead.payload.time)}` : "")}
                      </span>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="h-auto w-fit p-0"
                        onClick={() => setSelectedLeadId(lead.id)}
                      >
                        {t("clients.viewDetail")}
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}

      {displayLeads &&
      filteredLeads &&
      (filteredLeads.length > 0 || selectedLead) &&
      viewMode === "list" ? (
        <div
          className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"
          data-has-detail={selectedLead ? "true" : "false"}
        >
          <div className="grid min-w-0 gap-4">
          {filteredLeads.some(isComplete) ? (
            <section className="grid gap-2" aria-label={t("clients.completeRequests")}>
              <h2 className="text-sm font-semibold">{t("clients.completeRequests")}</h2>
              <ul className="grid gap-2">
            {filteredLeads.filter(isComplete).map((lead) => {
              const name = leadName(lead, t);
              const hasConversation = Boolean(matchingConversation(lead));
              const intent =
                typeof lead.payload.intent === "string"
                  ? intentLabel(lead.payload.intent, t)
                  : t("clients.defaultIntent");
              const statusLabel = t("clients.statusAria", { name });
              const statusId = `client-status-${lead.id}`;
              return (
                <li
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-background/60 p-3"
                  key={lead.id}
                >
                  <div className="grid min-w-0 gap-1">
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto w-fit justify-start p-0 text-sm font-medium"
                      aria-label={
                        hasConversation
                          ? t("clients.openConversationAria", { name })
                          : t("clients.viewAria", { name })
                      }
                      onClick={() => openLead(lead)}
                    >
                      {name}
                    </Button>
                    <span className="text-xs text-muted-foreground">{lead.phone}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(lead.createdAt, tenantTimezone, locale)} · {intent}
                    </span>
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={statusId} className="sr-only">
                      {statusLabel}
                    </Label>
                    <SelectField
                      id={statusId}
                      className="h-8 w-auto min-w-32"
                      value={lead.status}
                      disabled={pendingLeadId !== null}
                      options={LEAD_STATUS_OPTIONS.map((option) => ({
                        value: option.value,
                        label: t(option.labelKey),
                      }))}
                      onValueChange={(value) => changeStatus(lead.id, value)}
                    />
                  </div>
                </li>
              );
            })}
              </ul>
            </section>
          ) : null}
          {filteredLeads.some((lead) => !isComplete(lead)) ? (
            <section className="grid gap-2" aria-label={t("clients.incompleteRequests")}>
              <h2 className="text-sm font-semibold">{t("clients.incompleteRequests")}</h2>
              <ul className="grid gap-2">
                {filteredLeads.filter((lead) => !isComplete(lead)).map((lead) => {
                  const name = leadName(lead, t);
                  const hasConversation = Boolean(matchingConversation(lead));
                  const intent =
                    typeof lead.payload.intent === "string"
                      ? intentLabel(lead.payload.intent, t)
                      : t("clients.defaultIntent");
                  const statusLabel = t("clients.statusAria", { name });
                  const statusId = `client-status-${lead.id}`;
                  return (
                    <li
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-background/60 p-3"
                      key={lead.id}
                    >
                      <div className="grid min-w-0 gap-1">
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto w-fit justify-start p-0 text-sm font-medium"
                          aria-label={
                            hasConversation
                              ? t("clients.openConversationAria", { name })
                              : t("clients.viewAria", { name })
                          }
                          onClick={() => openLead(lead)}
                        >
                          {name}
                        </Button>
                        <span className="text-xs text-muted-foreground">{lead.phone}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(lead.createdAt, tenantTimezone, locale)} · {intent}{" "}
                          · {t("clients.incompleteBadge")}
                        </span>
                      </div>
                      <div className="grid gap-1">
                        <Label htmlFor={statusId} className="sr-only">
                          {statusLabel}
                        </Label>
                        <SelectField
                          id={statusId}
                          className="h-8 w-auto min-w-32"
                          value={lead.status}
                          disabled={pendingLeadId !== null}
                          options={LEAD_STATUS_OPTIONS.map((option) => ({
                            value: option.value,
                            label: t(option.labelKey),
                          }))}
                          onValueChange={(value) => changeStatus(lead.id, value)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
          </div>

          <aside
            className="grid content-start gap-3 rounded-xl border border-border bg-card p-4"
            aria-label={t("clients.detailAria")}
          >
            {selectedLead ? (
              <div className="grid gap-3">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto w-fit p-0"
                  onClick={() => setSelectedLeadId(null)}
                >
                  {t("clients.back")}
                </Button>
                <div className="grid gap-1">
                  <h2 className="text-base font-semibold">
                    {leadName(selectedLead, t)}
                  </h2>
                  <p className="text-xs text-muted-foreground">{selectedLead.phone}</p>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="client-detail-status">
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
                <dl className="grid gap-1 text-sm">
                  {formatLeadPayload(selectedLead.payload, t).map((field) => (
                    <div key={field.label}>
                      <dt className="text-xs text-muted-foreground">{field.label}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
                {selectedLead.reservation ? (
                  <section
                    className="grid gap-3 rounded-xl border border-border bg-background/60 p-3"
                    aria-label={t("clients.reservation.title")}
                  >
                    <h3 className="text-sm font-semibold">
                      {t("clients.reservation.title")}
                    </h3>
                    <dl className="grid gap-1 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("clients.reservation.date")}
                        </dt>
                        <dd>{selectedLead.reservation.date ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("clients.reservation.time")}
                        </dt>
                        <dd>{selectedLead.reservation.time ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("clients.reservation.partySize")}
                        </dt>
                        <dd>{selectedLead.reservation.partySize ?? "—"}</dd>
                      </div>
                      {selectedLead.reservation.area ? (
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            {t("clients.reservation.area")}
                          </dt>
                          <dd>{selectedLead.reservation.area}</dd>
                        </div>
                      ) : null}
                      {selectedLead.reservation.notes ? (
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            {t("clients.reservation.notes")}
                          </dt>
                          <dd>{selectedLead.reservation.notes}</dd>
                        </div>
                      ) : null}
                      {selectedLead.reservation.proposedTime ? (
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            {t("clients.reservation.proposedTime")}
                          </dt>
                          <dd>{selectedLead.reservation.proposedTime}</dd>
                        </div>
                      ) : null}
                    </dl>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={pendingLeadId !== null}
                        onClick={() => void performAction(selectedLead.id, "confirm")}
                      >
                        {t("clients.action.confirm")}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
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
                        variant="link"
                        size="sm"
                        className="h-auto p-0"
                        disabled={pendingLeadId !== null}
                        onClick={() => void performAction(selectedLead.id, "decline")}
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
                            onChange={(event) => setProposedTime(event.target.value)}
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
                    {selectedLead.statusHistory?.length ? (
                      <p className="text-xs text-muted-foreground">
                        {t("clients.history.count", {
                          count: selectedLead.statusHistory.length,
                        })}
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
                  <p className="text-sm text-muted-foreground">
                    {t("clients.noConversation")}
                  </p>
                ) : (
                  <Button
                    type="button"
                    className="w-fit"
                    onClick={() => openLead(selectedLead)}
                  >
                    {t("clients.openConversation")}
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("clients.selectPrompt")}
              </p>
            )}
          </aside>
        </div>
      ) : null}
    </section>
    </PageLayout>
  );
}
