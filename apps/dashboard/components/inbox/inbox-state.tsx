"use client";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n-provider";

export function InboxLoading({ label }: { label: string }) {
  return (
    <p
      role="status"
      aria-busy="true"
      className="p-4 text-sm text-muted-foreground"
    >
      {label}
    </p>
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
      className="grid gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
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
    <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
      {description}
    </div>
  );
}
