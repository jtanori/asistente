"use client";

import { startTransition, useOptimistic, useRef, useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { ApiError, api, messageFromBody } from "@/lib/api";
import {
  formatDateTime,
  LEAD_STATUS_OPTIONS,
  OWNER_DOT_CLASS,
  ownerLabel,
} from "@/lib/format";
import { formatLeadPayload, leadsForPhone } from "@/lib/inbox";
import { applyOptimisticLeadUpdate } from "@/lib/lead-optimistic";
import type { ConversationDetail, Lead } from "@/lib/types";
import { InboxEmpty, InboxErrorState, InboxLoading } from "./inbox-state";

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
    <div className="grid gap-5">
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">{t("context.title.contact")}</h3>
        <dl className="grid gap-2 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t("context.name")}</dt>
            <dd>{conversation.contactName ?? t("common.noName")}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("context.phone")}</dt>
            <dd>{conversation.phone}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("context.status")}</dt>
            <dd>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={
                    OWNER_DOT_CLASS[conversation.owner] ??
                    "size-2 shrink-0 rounded-full bg-muted-foreground"
                  }
                  aria-hidden="true"
                />
                {ownerLabel(conversation.owner, t)}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              {t("context.lastMessage")}
            </dt>
            <dd>
              {formatDateTime(
                conversation.lastMessageAt,
                tenantTimezone,
                locale,
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("context.since")}</dt>
            <dd>
              {formatDateTime(conversation.createdAt, tenantTimezone, locale)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t("context.client")}</h3>
          <Link
            href="/leads"
            className="text-xs font-medium text-primary underline underline-offset-2"
          >
            {t("context.viewClients")}
          </Link>
        </div>

        {actionError ? (
          <Alert variant="destructive">
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        ) : null}
        {notice ? (
          <Alert variant="success">
            <AlertDescription className="text-foreground">
              {notice}
            </AlertDescription>
          </Alert>
        ) : null}

        {leadsError ? (
          <InboxErrorState message={leadsError} onRetry={onRetryLeads} />
        ) : null}

        {leadsLoading && !leads ? (
          <InboxLoading label={t("context.loading")} />
        ) : null}

        {leads && matchedLeads.length === 0 ? (
          <InboxEmpty description={t("context.empty")} />
        ) : null}

        {matchedLeads.map((lead, index) => {
          const fields = formatLeadPayload(lead.payload, t);
          const statusLabel =
            index === 0
              ? t("context.statusAria")
              : t("context.statusAriaIndexed", { index: index + 1 });
          const statusId = `context-lead-status-${lead.id}`;
          return (
            <article
              className="grid gap-2 rounded-xl border border-border bg-background/60 p-3"
              key={lead.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {formatDateTime(lead.createdAt, tenantTimezone, locale)}
                </span>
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
                    onValueChange={(value) =>
                      changeLeadStatus(lead.id, value)
                    }
                  />
                </div>
              </div>
              {fields.length > 0 ? (
                <dl className="grid gap-1 text-sm">
                  {fields.map((field) => (
                    <div key={field.label}>
                      <dt className="text-xs text-muted-foreground">
                        {field.label}
                      </dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {t("context.noData")}
                </p>
              )}
            </article>
          );
        })}

        {matchedLeads.length === 3 ? (
          <p className="text-xs text-muted-foreground">
            {t("context.showingRecent")}
          </p>
        ) : null}
      </section>
    </div>
  );
}
