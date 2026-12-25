"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/components/i18n-provider";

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
      className={`error-box state-error${className ? ` ${className}` : ""}`}
      role="alert"
    >
      {title ? <p className="state-title flush">{title}</p> : null}
      <p className={title ? "state-message" : "flush"}>{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-secondary mt-8" onClick={onRetry}>
          {resolvedRetryLabel}
        </button>
      ) : null}
    </div>
  );
}
