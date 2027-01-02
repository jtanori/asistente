"use client";

import * as React from "react";
import { DataState } from "@/components/ui/data-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MousePointerClick, Search } from "lucide-react";
import { formatMessage } from "@/lib/utils";

export type MasterDetailMessages = {
  searchPlaceholder: string;
  searchLabel: string;
  emptyResultsTitle: string;
  emptyResultsDescription: string;
  clearSearch: string;
  emptyListTitle: string;
  emptyListDescription: string;
  clearFilters: string;
  selectItem: string;
  selectItemDescription: string;
};

export const defaultMasterDetailMessages: MasterDetailMessages = {
  searchPlaceholder: "Buscar…",
  searchLabel: "Buscar elementos",
  emptyResultsTitle: "Sin resultados",
  emptyResultsDescription: "No hay elementos para «{query}».",
  clearSearch: "Limpiar búsqueda",
  emptyListTitle: "Sin elementos",
  emptyListDescription: "Todavía no hay elementos para mostrar.",
  clearFilters: "Limpiar filtros",
  selectItem: "Selecciona un elemento",
  selectItemDescription: "Elige un elemento de la lista para ver su detalle.",
};

function resolveMasterDetailMessages(messages?: Partial<MasterDetailMessages>): MasterDetailMessages {
  return { ...defaultMasterDetailMessages, ...messages };
}

export type MasterDetailItem = {
  id: string;
  title: string;
  meta?: string;
  /** Extra haystack for the internal search (rich/custom rows). */
  searchText?: string;
};

export type MasterDetailRenderItemState = { selected: boolean };

export type MasterDetailBlockProps<T extends MasterDetailItem> = {
  items?: T[];
  status?: "pending" | "error" | "success";
  selectedId?: string;
  onSelect: (item: T) => void;
  onRetry?: () => void;
  renderDetail: (item: T) => React.ReactNode;
  /** Optional list header (title + count chip) above the search. */
  listTitle?: string;
  /** Count chip override; defaults to the total number of items. */
  listCount?: number;
  /** Optional text label replacing the numeric count chip (e.g. "5 open"). */
  listCountLabel?: string;
  /** Optional action rendered at the right of the list header. */
  listHeaderAction?: React.ReactNode;
  /** Optional left accent for non-selected rows (warning/danger attention). */
  getRowAccent?: (item: T) => "none" | "warning" | "danger";
  /** Clears the active list-level filter from the empty state. */
  onClearListFilter?: () => void;
  /**
   * Custom row composition (the block still provides the button, the
   * `--accent` selected background and the left primary bar). Without it,
   * rows render `title` + `meta`.
   */
  renderItem?: (item: T, state: MasterDetailRenderItemState) => React.ReactNode;
  messages?: Partial<MasterDetailMessages>;
};

export function MasterDetailBlock<T extends MasterDetailItem>({
  items,
  status = "success",
  selectedId,
  onSelect,
  onRetry,
  renderDetail,
  listTitle,
  listCount,
  listCountLabel,
  listHeaderAction,
  getRowAccent,
  onClearListFilter,
  renderItem,
  messages,
}: MasterDetailBlockProps<T>) {
  const t = resolveMasterDetailMessages(messages);
  const [query, setQuery] = React.useState("");
  const selected = items?.find((item) => item.id === selectedId);

  const filtered = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return (items ?? []).filter((item) =>
      `${item.title} ${item.meta ?? ""} ${item.searchText ?? ""}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [items, query]);

  return (
    <div className="grid min-h-0 min-w-0 flex-1 bg-card md:grid-cols-[20.5rem_minmax(0,1fr)]">
      <aside className="flex max-h-[40svh] min-h-0 flex-col border-r border-border-strong bg-inset md:max-h-none">
        <div className="border-b p-3">
          {listTitle ? (
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <span className="text-sm font-medium">{listTitle}</span>
              <div className="flex items-center gap-2">
                {listCountLabel ? (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {listCountLabel}
                  </span>
                ) : (
                  <Badge variant="secondary" className="rounded-full tabular-nums">
                    {listCount ?? items?.length ?? 0}
                  </Badge>
                )}
                {listHeaderAction}
              </div>
            </div>
          ) : null}
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchLabel}
              className="pl-9"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-2">
          <DataState
            status={status}
            data={filtered}
            onRetry={onRetry}
            loading={
              <div className="grid gap-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            }
            empty={
              query ? (
                <Empty className="border-0">
                  <EmptyTitle>{t.emptyResultsTitle}</EmptyTitle>
                  <EmptyDescription>
                    {formatMessage(t.emptyResultsDescription, { query })}
                  </EmptyDescription>
                  <EmptyContent>
                    <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                      {t.clearSearch}
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <Empty className="border-0">
                  <EmptyTitle>{t.emptyListTitle}</EmptyTitle>
                  <EmptyDescription>{t.emptyListDescription}</EmptyDescription>
                  {onClearListFilter ? (
                    <EmptyContent>
                      <Button variant="outline" size="sm" onClick={onClearListFilter}>
                        {t.clearFilters}
                      </Button>
                    </EmptyContent>
                  ) : null}
                </Empty>
              )
            }
          >
            {(list) => (
              <div className="grid gap-1">
                {list.map((item) => {
                  const isSelected = item.id === selectedId;
                  const accent = getRowAccent?.(item) ?? "none";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelect(item)}
                      data-owner-accent={accent === "none" ? undefined : accent}
                      className={`relative flex w-full flex-col gap-1 rounded-md border-l-[3px] p-3 text-left text-sm transition-colors hover:bg-hover ${
                        isSelected ? "bg-brand-soft font-medium" : ""
                      } ${
                        accent === "warning"
                          ? "border-l-warning"
                          : accent === "danger"
                            ? "border-l-destructive"
                            : "border-l-transparent"
                      }`}
                    >
                      {isSelected ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-[3px] bg-primary"
                        />
                      ) : null}
                      {renderItem ? (
                        renderItem(item, { selected: isSelected })
                      ) : (
                        <>
                          <span>{item.title}</span>
                          {item.meta && (
                            <span className="text-xs text-muted-foreground">{item.meta}</span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </DataState>
        </div>
      </aside>

      <section className="min-w-0 overflow-hidden bg-card">
        {selected ? (
          renderDetail(selected)
        ) : (
          <div className="grid h-full place-items-center">
            <Empty className="max-w-md border-0">
              <EmptyMedia><MousePointerClick className="size-10" /></EmptyMedia>
              <EmptyTitle>{t.selectItem}</EmptyTitle>
              <EmptyDescription>{t.selectItemDescription}</EmptyDescription>
            </Empty>
          </div>
        )}
      </section>
    </div>
  );
}
