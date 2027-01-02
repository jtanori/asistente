"use client";

import { startTransition, useOptimistic, useRef, useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { OwnershipIndicator } from "@/components/ui/status";
import { ApiError, api, messageFromBody } from "@/lib/api";
import {
  formatDateTime,
  LEAD_STATUS_OPTIONS,
  ownerLabel,
} from "@/lib/format";
import {
  formatLeadPayload,
  isReservationLead,
  leadsForPhone,
  reservationFieldsForLead,
} from "@/lib/inbox";
import { applyOptimisticLeadUpdate } from "@/lib/lead-optimistic";
import { ownershipKindForOwner } from "@/lib/status";
import { cn } from "@/lib/utils";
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
  const primaryLead = matchedLeads[0] ?? null;
  const primaryIntentFields = primaryLead
    ? isReservationLead(primaryLead)
      ? reservationFieldsForLead(primaryLead, t)
      : formatLeadPayload(primaryLead.payload, t)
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
    <div className="grid gap-4" data-slot="context-panel">
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">{t("context.title.contact")}</h3>
        <dl className="grid gap-2 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-xs text-muted-foreground">{t("context.name")}</dt>
            <dd className="min-w-0 break-words text-right">
              {conversation.contactName ?? t("common.noName")}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-xs text-muted-foreground">{t("context.phone")}</dt>
            <dd className="min-w-0 break-words text-right">{conversation.phone}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-xs text-muted-foreground">{t("context.status")}</dt>
            <dd className="min-w-0 text-right">
              <OwnershipIndicator kind={ownershipKindForOwner(conversation.owner)}>
                {ownerLabel(conversation.owner, t)}
              </OwnershipIndicator>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-xs text-muted-foreground">
              {t("context.lastMessage")}
            </dt>
            <dd className="min-w-0 text-right tabular-nums">
              {formatDateTime(
                conversation.lastMessageAt,
                tenantTimezone,
                locale,
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-xs text-muted-foreground">{t("context.since")}</dt>
            <dd className="min-w-0 text-right tabular-nums">
              {formatDateTime(conversation.createdAt, tenantTimezone, locale)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="grid gap-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t("context.title.client")}</h3>
          <Link
            href="/leads"
            className="text-xs font-medium text-link underline underline-offset-2"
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
          <InboxLoading label={t("context.loading")} variant="context" className="p-0" />
        ) : null}

        {leads && matchedLeads.length === 0 ? (
          <InboxEmpty description={t("context.empty")} />
        ) : null}

        {matchedLeads.map((lead, index) => {
          const primary = index === 0;
          const secondaryFields = primary ? [] : formatLeadPayload(lead.payload, t);
          const statusLabel =
            primary
              ? t("context.statusAria")
              : t("context.statusAriaIndexed", { index: index + 1 });
          const statusId = `context-lead-status-${lead.id}`;
          return (
            <div
              className="grid gap-2 border-t border-border-subtle pt-3 first:border-t-0 first:pt-0"
              key={lead.id}
              data-slot="context-lead"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    {t("context.leadCreated")}
                  </span>
                  <span className="text-sm tabular-nums">
                    {formatDateTime(lead.createdAt, tenantTimezone, locale)}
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
                    onValueChange={(value) =>
                      changeLeadStatus(lead.id, value)
                    }
                  />
                </div>
              </div>
              {!primary ? (
                secondaryFields.length > 0 ? (
                  <dl className="grid gap-1 text-sm">
                    {secondaryFields.map((field) => (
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
                )
              ) : null}
            </div>
          );
        })}

        {matchedLeads.length === 3 ? (
          <p className="text-xs text-muted-foreground">
            {t("context.showingRecent")}
          </p>
        ) : null}
      </section>

      {primaryLead && primaryIntentFields.length > 0 ? (
        <section className="grid gap-2 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">{t("context.title.intent")}</h3>
          <dl className="grid gap-1 text-sm">
            {primaryIntentFields.map((field) => (
              <div
                key={field.label}
                className="flex items-baseline justify-between gap-3"
              >
                <dt className="text-xs text-muted-foreground">{field.label}</dt>
                <dd className="min-w-0 text-right">{field.value}</dd>
              </div>
            ))}
          </dl>
          {isReservationLead(primaryLead) ? (
            <>
              <p
                className={cn(
                  "rounded-md border px-2.5 py-1.5 text-xs text-foreground",
                  primaryLead.status === "converted"
                    ? "border-success-border bg-success-soft"
                    : "border-warning-border bg-warning-soft",
                )}
              >
                {primaryLead.status === "converted"
                  ? t("thread.request.confirmed")
                  : t("thread.request.received")}
              </p>
              <Link
                href="/leads"
                className="w-fit text-xs font-medium text-link underline underline-offset-2"
              >
                {t("context.reviewRequest")}
              </Link>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
