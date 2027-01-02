"use client";

import type { MasterDetailItem } from "@/components/master-detail-block";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { formatDateTime, OWNER_DOT_CLASS, ownerLabel } from "@/lib/format";
import { INBOX_FILTERS } from "@/lib/inbox";
import { cn } from "@/lib/utils";
import type { ConversationListItem, Owner } from "@/lib/types";

export type InboxConversationItem = MasterDetailItem & {
  conversation: ConversationListItem;
};

export function ConversationFilters({
  owner,
  onOwnerChange,
}: {
  owner: "" | Owner;
  onOwnerChange: (owner: "" | Owner) => void;
}) {
  const { t } = useI18n();
  return (
    <div
      className="flex min-w-0 flex-nowrap items-center gap-1 overflow-x-auto"
      role="group"
      aria-label={t("inbox.list.filterAria")}
    >
      {INBOX_FILTERS.map((filter) => {
        const active = owner === filter.value;
        return (
          <button
            key={filter.value || "all"}
            type="button"
            aria-pressed={active}
            onClick={() => onOwnerChange(filter.value)}
            className={cn(
              "inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium transition-colors motion-reduce:transition-none",
              active
                ? "border-brand-soft-border bg-brand-soft text-foreground"
                : "border-border bg-card text-secondary-text hover:bg-hover hover:text-foreground",
            )}
          >
            {t(filter.labelKey)}
          </button>
        );
      })}
    </div>
  );
}

export function ConversationRow({ item }: { item: InboxConversationItem }) {
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  const conversation = item.conversation;
  return (
    <span className="grid min-w-0 gap-1">
      <span className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-sm font-medium">
          {conversation.contactName ?? t("common.noName")}
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {formatDateTime(conversation.lastMessageAt, tenantTimezone, locale)}
        </span>
      </span>
      <span className="truncate text-xs text-muted-foreground">
        {conversation.phone}
      </span>
      <span className="line-clamp-2 text-xs text-muted-foreground">
        {conversation.lastMessage?.body ?? "—"}
      </span>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span
          className={
            OWNER_DOT_CLASS[conversation.owner] ??
            "size-2 shrink-0 rounded-full bg-muted-foreground"
          }
          aria-hidden="true"
        />
        {ownerLabel(conversation.owner, t)}
      </span>
    </span>
  );
}
