import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "empty-state grid gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center",
        className,
      )}
    >
      {title ? (
        <p className="empty-state-title text-base font-medium">{title}</p>
      ) : null}
      {description ? (
        <p className="empty text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? (
        <div className="empty-state-action flex justify-center">{action}</div>
      ) : null}
    </div>
  );
}
