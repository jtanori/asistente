"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

export function InboxLoading({
  label,
  variant = "messages",
  className,
}: {
  label: string;
  variant?: "messages" | "context";
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn("grid gap-3 p-4", className)}
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="grid gap-2" aria-hidden="true">
        {variant === "messages" ? (
          <>
            <Skeleton className="h-16 w-[70%] self-start" />
            <Skeleton className="h-14 w-[62%] self-end" />
            <Skeleton className="h-20 w-[74%] self-start" />
          </>
        ) : (
          <>
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </>
        )}
      </div>
    </div>
  );
}

export function InboxBoardLoading({ label }: { label: string }) {
  return (
    <div
      className="grid min-h-0 flex-1 xl:grid-cols-[minmax(0,1fr)_22.5rem]"
      data-slot="inbox-board-loading"
    >
      <div className="grid min-h-0 min-w-0 flex-1 bg-card md:grid-cols-[20.5rem_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-r border-border-strong bg-inset p-3">
          <p
            role="status"
            aria-busy="true"
            className="px-1 pb-3 text-sm text-muted-foreground"
          >
            {label}
          </p>
          <div className="grid gap-2" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="grid gap-1.5 rounded-md border border-border-subtle bg-card p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        </aside>
        <section
          className="flex min-h-0 min-w-0 flex-col gap-4 bg-card p-4 md:p-6"
          aria-hidden="true"
        >
          <div className="grid gap-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="grid gap-3">
            <Skeleton className="h-14 w-[68%] self-start" />
            <Skeleton className="h-14 w-[58%] self-end" />
            <Skeleton className="h-16 w-[72%] self-start" />
          </div>
          <Skeleton className="mt-auto h-20 w-full" />
        </section>
      </div>
      <aside
        className="hidden min-h-0 border-l border-border-strong bg-inset p-4 xl:block"
        aria-hidden="true"
      >
        <div className="grid gap-4">
          <Skeleton className="h-5 w-1/2" />
          <div className="grid gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="h-9 w-full" />
          <div className="grid gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </aside>
    </div>
  );
}

export function InboxErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-lg border border-destructive-border bg-destructive-soft p-3 text-sm text-foreground"
    >
      <p>{message}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-fit"
          onClick={onRetry}
        >
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

export function InboxEmpty({ description }: { description: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border-subtle bg-inset p-4 text-center text-sm text-muted-foreground">
      {description}
    </div>
  );
}
