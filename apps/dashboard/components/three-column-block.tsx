"use client";

import type { CSSProperties, ReactNode } from "react";
import {
  MasterDetailBlock,
  type MasterDetailBlockProps,
  type MasterDetailItem,
} from "@/components/master-detail-block";

export function ThreeColumnBlock<T extends MasterDetailItem>({
  renderResources,
  renderCollapsedResources,
  resourcesCollapsed = false,
  resourcesWidth = "22.5rem",
  items,
  selectedId,
  ...props
}: MasterDetailBlockProps<T> & {
  renderResources: (item: T | undefined) => ReactNode;
  /** Renders the narrow expand handle when the resources rail is collapsed. */
  renderCollapsedResources?: () => ReactNode;
  /** Collapses the resources rail to a narrow handle on desktop. */
  resourcesCollapsed?: boolean;
  /**
   * Resources rail width at `xl` (any CSS length). Default `22.5rem`
   * (≈360px, per the archetype render; previously fixed at 16rem).
   */
  resourcesWidth?: string;
}) {
  const selected = items?.find((item) => item.id === selectedId);

  return (
    <div
      className={`grid min-h-0 min-w-0 flex-1 ${
        resourcesCollapsed
          ? "xl:grid-cols-[minmax(0,1fr)_3rem]"
          : "xl:grid-cols-[minmax(0,1fr)_var(--tc-resources-width)]"
      }`}
      style={{ "--tc-resources-width": resourcesWidth } as CSSProperties}
    >
      <MasterDetailBlock
        {...props}
        items={items}
        selectedId={selectedId}
      />

      {resourcesCollapsed ? (
        <aside className="hidden min-h-0 flex-col items-center border-l border-border-strong bg-inset py-3 xl:flex">
          {renderCollapsedResources?.()}
        </aside>
      ) : (
        <aside className="hidden min-h-0 overflow-auto border-l border-border-strong bg-inset p-4 xl:block">
          {renderResources(selected)}
        </aside>
      )}
    </div>
  );
}
