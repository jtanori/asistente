"use client";

import { useState } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, INTENT_LABELS, LEAD_STATUS_LABELS } from "@/lib/format";
import { formatLeadPayload } from "@/lib/inbox";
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

function leadName(lead: Lead): string {
  return lead.contactName ?? lead.phone ?? "Sin nombre";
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
    <section className="clients-view" aria-label="Clientes">
      <div className="row-between">
        <div>
          <h2 className="section-title flush">Clientes</h2>
          <p className="meta mt-4">
            {leads ? `${leads.length} ${leads.length === 1 ? "cliente" : "clientes"}` : "—"}
          </p>
        </div>
      </div>

      {actionError ? <InlineNotice tone="error">{actionError}</InlineNotice> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      {error ? <ErrorState message={error} onRetry={onRetry} /> : null}

      {loading && !leads ? <LoadingState label="Cargando clientes…" /> : null}

      {leads && leads.length === 0 ? (
        <EmptyState description="Aún no hay clientes. Cuando el asistente tome los datos de un mensaje aparecerán aquí." />
      ) : null}

      {leads && leads.length > 0 ? (
        <div className="clients-layout" data-has-detail={selectedLead ? "true" : "false"}>
          <ul className="clients-list">
            {leads.map((lead) => {
              const name = leadName(lead);
              const hasConversation = Boolean(matchingConversation(lead));
              const intent =
                typeof lead.payload.intent === "string"
                  ? (INTENT_LABELS[lead.payload.intent] ?? lead.payload.intent)
                  : "Consulta";
              return (
                <li className="client-card" key={lead.id}>
                  <div className="client-card-main">
                    <button
                      type="button"
                      className="btn-link client-open"
                      aria-label={
                        hasConversation ? `Abrir conversación de ${name}` : `Ver cliente ${name}`
                      }
                      onClick={() => openLead(lead)}
                    >
                      {name}
                    </button>
                    <span className="meta">{lead.phone}</span>
                    <span className="meta">
                      {formatDateTime(lead.createdAt, tenantTimezone)} · {intent}
                    </span>
                  </div>
                  <select
                    className="select select-status"
                    aria-label={`Estado de ${name}`}
                    value={lead.status}
                    disabled={pendingLeadId === lead.id}
                    onChange={(event) => changeStatus(lead.id, event.target.value)}
                  >
                    {Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>

          <aside className="client-detail" aria-label="Detalle del cliente">
            {selectedLead ? (
              <div className="stack">
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => setSelectedLeadId(null)}
                >
                  Volver a clientes
                </button>
                <div>
                  <h3 className="section-title flush">{leadName(selectedLead)}</h3>
                  <p className="meta mt-4">{selectedLead.phone}</p>
                </div>
                <div className="field">
                  <label className="label" htmlFor="client-detail-status">
                    Estado del cliente
                  </label>
                  <select
                    id="client-detail-status"
                    className="select select-status"
                    value={selectedLead.status}
                    disabled={pendingLeadId === selectedLead.id}
                    onChange={(event) => changeStatus(selectedLead.id, event.target.value)}
                  >
                    {Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <dl className="context-facts context-facts-compact">
                  {formatLeadPayload(selectedLead.payload).map((field) => (
                    <div key={field.label}>
                      <dt>{field.label}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
                {!matchingConversation(selectedLead) ? (
                  <p className="muted flush">Sin conversación registrada</p>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openLead(selectedLead)}
                  >
                    Abrir conversación
                  </button>
                )}
              </div>
            ) : (
              <p className="empty flush">
                Selecciona un cliente para ver sus datos. Si tiene conversación, se abrirá el hilo.
              </p>
            )}
          </aside>
        </div>
      ) : null}
    </section>
  );
}
