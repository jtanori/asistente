"use client";

import { useState } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, LEAD_STATUS_LABELS, OWNER_DOT_CLASS, OWNER_LABELS } from "@/lib/format";
import { formatLeadPayload, leadsForPhone } from "@/lib/inbox";
import type { ConversationDetail, Lead } from "@/lib/types";

interface ContextPanelProps {
  conversation: ConversationDetail["conversation"];
  leads: Lead[] | null;
  leadsLoading: boolean;
  leadsError: string | null;
  onRetryLeads: () => void;
  onLeadUpdated: () => Promise<void> | void;
  onOpenClients: () => void;
}

export function ContextPanel({
  conversation,
  leads,
  leadsLoading,
  leadsError,
  onRetryLeads,
  onLeadUpdated,
  onOpenClients,
}: ContextPanelProps) {
  const tenantTimezone = useTenantTimezone();
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const matchedLeads = leads ? leadsForPhone(leads, conversation.phone).slice(0, 3) : [];

  async function changeLeadStatus(leadId: string, status: string) {
    setPendingLeadId(leadId);
    setActionError(null);
    setNotice(null);
    try {
      await api(`leads/${leadId}`, { method: "PATCH", body: { status } });
      await onLeadUpdated();
      setNotice("Estado del cliente actualizado.");
    } catch (cause) {
      const fallback = "No se pudo actualizar el estado del cliente.";
      setActionError(
        cause instanceof ApiError && cause.status >= 500
          ? fallback
          : messageFromBody(cause, fallback),
      );
    } finally {
      setPendingLeadId(null);
    }
  }

  return (
    <div className="context-content">
      <section className="context-section">
        <h3 className="context-title">Contacto</h3>
        <dl className="context-facts">
          <div>
            <dt>Nombre</dt>
            <dd>{conversation.contactName ?? "Sin nombre"}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>{conversation.phone}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>
              <span className="status">
                <span
                  className={OWNER_DOT_CLASS[conversation.owner] ?? "dot"}
                  aria-hidden="true"
                />
                {OWNER_LABELS[conversation.owner] ?? conversation.owner}
              </span>
            </dd>
          </div>
          <div>
            <dt>Último mensaje</dt>
            <dd>{formatDateTime(conversation.lastMessageAt, tenantTimezone)}</dd>
          </div>
          <div>
            <dt>Conversación desde</dt>
            <dd>{formatDateTime(conversation.createdAt, tenantTimezone)}</dd>
          </div>
        </dl>
      </section>

      <section className="context-section">
        <div className="row-between">
          <h3 className="context-title flush">Cliente</h3>
          <button type="button" className="btn-link" onClick={onOpenClients}>
            Ver clientes
          </button>
        </div>

        {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
        {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

        {leadsError ? <ErrorState message={leadsError} onRetry={onRetryLeads} /> : null}

        {leadsLoading && !leads ? <LoadingState label="Cargando cliente…" /> : null}

        {leads && matchedLeads.length === 0 ? (
          <EmptyState description="No hay un cliente reciente para este contacto." />
        ) : null}

        {matchedLeads.map((lead, index) => {
          const fields = formatLeadPayload(lead.payload);
          return (
            <article className="lead-card" key={lead.id}>
              <div className="lead-card-top">
                <span className="meta">{formatDateTime(lead.createdAt, tenantTimezone)}</span>
                <select
                  className="select select-status"
                  aria-label={index === 0 ? "Estado del cliente" : `Estado del cliente ${index + 1}`}
                  value={lead.status}
                  disabled={pendingLeadId === lead.id}
                  onChange={(event) => changeLeadStatus(lead.id, event.target.value)}
                >
                  {Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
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
                <p className="meta flush">Sin datos capturados.</p>
              )}
            </article>
          );
        })}

        {matchedLeads.length === 3 ? (
          <p className="meta flush">Mostrando los 3 clientes más recientes de este contacto.</p>
        ) : null}
      </section>
    </div>
  );
}
