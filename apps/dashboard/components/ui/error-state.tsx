import type { ReactNode } from "react";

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
  retryLabel = "Reintentar",
  className,
}: ErrorStateProps) {
  return (
    <div
      className={`error-box state-error${className ? ` ${className}` : ""}`}
      role="alert"
    >
      {title ? <p className="state-title flush">{title}</p> : null}
      <p className={title ? "state-message" : "flush"}>{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-secondary mt-8" onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
