"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel,
  className,
}: ErrorStateProps) {
  const { t } = useI18n();
  const resolvedRetryLabel = retryLabel ?? t("common.retry");
  return (
    <div
      className={cn(
        "error-box state-error grid gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground",
        className,
      )}
      role="alert"
    >
      {title ? <p className="state-title font-semibold">{title}</p> : null}
      <p className={title ? "state-message" : undefined}>{message}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-fit"
          onClick={onRetry}
        >
          {resolvedRetryLabel}
        </Button>
      ) : null}
    </div>
  );
}
