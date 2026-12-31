"use client";

import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  variant?: "inline" | "block";
  className?: string;
}

export function LoadingState({
  label,
  variant = "inline",
  className,
}: LoadingStateProps) {
  const { t } = useI18n();
  return (
    <p
      className={cn(
        "loading text-sm text-muted-foreground",
        variant === "block" &&
          "loading-block rounded-lg border border-border bg-muted/30 p-4",
        className,
      )}
      role="status"
      aria-busy="true"
    >
      {label ?? t("common.loading")}
    </p>
  );
}
