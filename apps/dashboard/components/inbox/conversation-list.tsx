"use client";

import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui";
import { formatDateTime, OWNER_DOT_CLASS, ownerLabel } from "@/lib/format";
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
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  return (
    <aside className="inbox-sidebar" aria-label={t("inbox.list.aria")}>
      <div className="sidebar-heading">
        <h2 className="section-title flush">{t("inbox.list.title")}</h2>
        <span className="meta">{items ? `${items.length}` : "—"}</span>
      </div>

      <div className="filter-chips" role="group" aria-label={t("inbox.list.filterAria")}>
        {INBOX_FILTERS.map((filter) => (
          <button
            key={filter.value || "all"}
            type="button"
            className={`chip${owner === filter.value ? " active" : ""}`}
            aria-pressed={owner === filter.value}
            onClick={() => onOwnerChange(filter.value)}
          >
            {t(filter.labelKey)}
          </button>
        ))}
      </div>

      {error ? <ErrorState message={error} onRetry={onRetry} /> : null}

      {!items && loading ? <LoadingState label={t("inbox.list.loading")} /> : null}

      {items && items.length === 0 ? (
        <EmptyState
          description={
            owner ? t("inbox.list.emptyFiltered") : t("inbox.list.empty")
          }
        />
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
                      {item.contactName ?? t("common.noName")}
                    </span>
                    <span className="meta">{formatDateTime(item.lastMessageAt, tenantTimezone, locale)}</span>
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
                    {ownerLabel(item.owner, t)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {items && items.length === 100 ? (
        <p className="meta sidebar-note">{t("inbox.list.limit")}</p>
      ) : null}
    </aside>
  );
}
