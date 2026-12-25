"use client";

import { useState } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, LEAD_STATUS_OPTIONS, intentLabel } from "@/lib/format";
import { formatNumber } from "@/lib/format";
import { formatLeadPayload } from "@/lib/inbox";
import type { Translator } from "@/lib/i18n";
import type { ConversationListItem, Lead } from "@/lib/types";

interface ClientsViewProps {
  leads: Lead[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  conversations: ConversationListItem[] | null;
  onOpenConversation: (conversationId: string) => void;
  onLeadUpdated: () => Promise<void> | void;
}

function leadName(lead: Lead, t: Translator): string {
  return lead.contactName ?? lead.phone ?? t("common.noName");
}

export function ClientsView({
  leads,
  loading,
  error,
  onRetry,
  conversations,
  onOpenConversation,
  onLeadUpdated,
}: ClientsViewProps) {
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedLead = leads?.find((lead) => lead.id === selectedLeadId) ?? null;

  async function changeStatus(leadId: string, status: string) {
    setPendingLeadId(leadId);
    setActionError(null);
    setNotice(null);
    try {
      await api(`leads/${leadId}`, { method: "PATCH", body: { status } });
      await onLeadUpdated();
      setNotice(t("context.notice.updated"));
    } catch (cause) {
      const fallback = t("context.error.status");
      setActionError(
        cause instanceof ApiError && cause.status >= 500
          ? fallback
          : messageFromBody(cause, fallback),
      );
    } finally {
      setPendingLeadId(null);
    }
  }

  function matchingConversation(lead: Lead): ConversationListItem | undefined {
    return conversations?.find((conversation) => conversation.phone === lead.phone);
  }

  function openLead(lead: Lead) {
    const conversation = matchingConversation(lead);
    if (conversation) {
      onOpenConversation(conversation.id);
    } else {
      setSelectedLeadId(lead.id);
    }
  }

  return (
    <section className="clients-view" aria-label={t("clients.aria")}>
      <div className="row-between">
        <div>
          <h2 className="section-title flush">{t("clients.title")}</h2>
          <p className="meta mt-4">
            {leads
              ? leads.length === 1
                ? t("clients.countOne", { count: formatNumber(leads.length, locale) })
                : t("clients.countMany", { count: formatNumber(leads.length, locale) })
              : "—"}
          </p>
        </div>
      </div>

      {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      {error ? <ErrorState message={error} onRetry={onRetry} /> : null}

      {loading && !leads ? <LoadingState label={t("clients.loading")} /> : null}

      {leads && leads.length === 0 ? (
        <EmptyState description={t("clients.empty")} />
      ) : null}

      {leads && leads.length > 0 ? (
        <div className="clients-layout" data-has-detail={selectedLead ? "true" : "false"}>
          <ul className="clients-list">
            {leads.map((lead) => {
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
                    disabled={pendingLeadId === lead.id}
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
                  <h3 className="section-title flush">{leadName(selectedLead, t)}</h3>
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
                    disabled={pendingLeadId === selectedLead.id}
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
                {!matchingConversation(selectedLead) ? (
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
  );
}
