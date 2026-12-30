"use client";

import { startTransition, useOptimistic, useRef, useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, LEAD_STATUS_OPTIONS, OWNER_DOT_CLASS, ownerLabel } from "@/lib/format";
import { formatLeadPayload, leadsForPhone } from "@/lib/inbox";
import { applyOptimisticLeadUpdate } from "@/lib/lead-optimistic";
import type { ConversationDetail, Lead } from "@/lib/types";

interface ContextPanelProps {
  conversation: ConversationDetail["conversation"];
  leads: Lead[] | null;
  leadsLoading: boolean;
  leadsError: string | null;
  onRetryLeads: () => void;
  onLeadUpdated: () => Promise<void> | void;
}

export function ContextPanel({
  conversation,
  leads,
  leadsLoading,
  leadsError,
  onRetryLeads,
  onLeadUpdated,
}: ContextPanelProps) {
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pendingLeadIdRef = useRef<string | null>(null);
  const [optimisticLeads, addOptimisticLead] = useOptimistic(
    leads ?? [],
    applyOptimisticLeadUpdate,
  );

  const matchedLeads = leads
    ? leadsForPhone(optimisticLeads, conversation.phone).slice(0, 3)
    : [];

  function changeLeadStatus(leadId: string, status: string) {
    if (pendingLeadIdRef.current !== null) return;
    pendingLeadIdRef.current = leadId;
    setPendingLeadId(leadId);
    setActionError(null);
    setNotice(null);
    startTransition(async () => {
      addOptimisticLead({ leadId, status });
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
        pendingLeadIdRef.current = null;
        setPendingLeadId(null);
      }
    });
  }

  return (
    <div className="context-content">
      <section className="context-section">
        <h3 className="context-title">{t("context.title.contact")}</h3>
        <dl className="context-facts">
          <div>
            <dt>{t("context.name")}</dt>
            <dd>{conversation.contactName ?? t("common.noName")}</dd>
          </div>
          <div>
            <dt>{t("context.phone")}</dt>
            <dd>{conversation.phone}</dd>
          </div>
          <div>
            <dt>{t("context.status")}</dt>
            <dd>
              <span className="status">
                <span
                  className={OWNER_DOT_CLASS[conversation.owner] ?? "dot"}
                  aria-hidden="true"
                />
                {ownerLabel(conversation.owner, t)}
              </span>
            </dd>
          </div>
          <div>
            <dt>{t("context.lastMessage")}</dt>
            <dd>{formatDateTime(conversation.lastMessageAt, tenantTimezone, locale)}</dd>
          </div>
          <div>
            <dt>{t("context.since")}</dt>
            <dd>{formatDateTime(conversation.createdAt, tenantTimezone, locale)}</dd>
          </div>
        </dl>
      </section>

      <section className="context-section">
        <div className="row-between">
          <h3 className="context-title flush">{t("context.client")}</h3>
          <Link href="/leads" className="btn-link">
            {t("context.viewClients")}
          </Link>
        </div>

        {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
        {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

        {leadsError ? <ErrorState message={leadsError} onRetry={onRetryLeads} /> : null}

        {leadsLoading && !leads ? <LoadingState label={t("context.loading")} /> : null}

        {leads && matchedLeads.length === 0 ? (
          <EmptyState description={t("context.empty")} />
        ) : null}

        {matchedLeads.map((lead, index) => {
          const fields = formatLeadPayload(lead.payload, t);
          return (
            <article className="lead-card" key={lead.id}>
              <div className="lead-card-top">
                <span className="meta">{formatDateTime(lead.createdAt, tenantTimezone, locale)}</span>
                <select
                  className="select select-status"
                  aria-label={
                    index === 0
                      ? t("context.statusAria")
                      : t("context.statusAriaIndexed", { index: index + 1 })
                  }
                  value={lead.status}
                  disabled={pendingLeadId !== null}
                  onChange={(event) => changeLeadStatus(lead.id, event.target.value)}
                >
                  {LEAD_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.labelKey)}
                    </option>
                  ))}
                </select>
              </div>
              {fields.length > 0 ? (
                <dl className="context-facts context-facts-compact">
                  {fields.map((field) => (
                    <div key={field.label}>
                      <dt>{field.label}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="meta flush">{t("context.noData")}</p>
              )}
            </article>
          );
        })}

        {matchedLeads.length === 3 ? (
          <p className="meta flush">{t("context.showingRecent")}</p>
        ) : null}
      </section>
    </div>
  );
}
