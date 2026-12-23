"use client";

import { formatDateTime, OWNER_DOT_CLASS, OWNER_LABELS } from "@/lib/format";
import { INBOX_FILTERS } from "@/lib/inbox";
import type { ConversationListItem, Owner } from "@/lib/types";

interface ConversationListProps {
  owner: "" | Owner;
  onOwnerChange: (owner: "" | Owner) => void;
  items: ConversationListItem[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function ConversationList({
  owner,
  onOwnerChange,
  items,
  loading,
  error,
  onRetry,
  selectedId,
  onSelect,
}: ConversationListProps) {
  return (
    <aside className="inbox-sidebar" aria-label="Conversaciones">
      <div className="sidebar-heading">
        <h2 className="section-title flush">Conversaciones</h2>
        <span className="meta">{items ? `${items.length}` : "—"}</span>
      </div>

      <div className="filter-chips" role="group" aria-label="Filtrar conversaciones">
        {INBOX_FILTERS.map((filter) => (
          <button
            key={filter.value || "all"}
            type="button"
            className={`chip${owner === filter.value ? " active" : ""}`}
            aria-pressed={owner === filter.value}
            onClick={() => onOwnerChange(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {error && !items ? (
        <div className="error-box" role="alert">
          <p className="flush">{error}</p>
          <button type="button" className="btn btn-secondary mt-8" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      ) : null}

      {error && items ? (
        <div className="error-box" role="alert">
          <p className="flush">{error}</p>
          <button type="button" className="btn btn-secondary mt-8" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      ) : null}

      {!items && loading ? <p className="loading">Cargando conversaciones…</p> : null}

      {items && items.length === 0 ? (
        <p className="empty">
          {owner
            ? "No hay conversaciones con este filtro."
            : "Aún no hay conversaciones. Cuando llegue un mensaje por WhatsApp aparecerá aquí."}
        </p>
      ) : null}

      {items && items.length > 0 ? (
        <ul className="conversation-list">
          {items.map((item) => {
            const selected = item.id === selectedId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`conversation-item${selected ? " active" : ""}`}
                  aria-current={selected ? "true" : undefined}
                  onClick={() => onSelect(item.id)}
                >
                  <span className="conversation-item-top">
                    <span className="conversation-name">
                      {item.contactName ?? "Sin nombre"}
                    </span>
                    <span className="meta">{formatDateTime(item.lastMessageAt)}</span>
                  </span>
                  <span className="meta conversation-phone">{item.phone}</span>
                  <span className="conversation-preview">
                    {item.lastMessage?.body ?? "—"}
                  </span>
                  <span className="status conversation-status">
                    <span
                      className={OWNER_DOT_CLASS[item.owner] ?? "dot"}
                      aria-hidden="true"
                    />
                    {OWNER_LABELS[item.owner] ?? item.owner}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {items && items.length === 100 ? (
        <p className="meta sidebar-note">
          Mostrando hasta 100 conversaciones recientes.
        </p>
      ) : null}
    </aside>
  );
}
