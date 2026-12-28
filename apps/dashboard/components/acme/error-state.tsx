import * as React from "react";
import { CircleAlert, TriangleAlert, RotateCcw } from "lucide-react";
import { Empty, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/acme/empty";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ErrorStateMessages = {
  title: string;
  description: string;
  retryLabel: string;
  retryingLabel: string;
};

export const defaultErrorStateMessages: ErrorStateMessages = {
  title: "Algo salió mal",
  description: "No pudimos cargar los datos. Inténtalo de nuevo.",
  retryLabel: "Reintentar",
  retryingLabel: "Reintentando…",
};

interface ErrorStateProps extends React.ComponentProps<"div"> {
  title?: string;
  description?: string;
  /** Código de diagnóstico opcional (`ERR_TIMEOUT · req_8f2c`); se renderiza como chip mono. */
  code?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Marca el reintento en curso: botón en estado `loading` con etiqueta de reconexión. */
  retrying?: boolean;
  retryingLabel?: string;
  variant?: "default" | "compact";
  messages?: Partial<ErrorStateMessages>;
}

function ErrorState({
  title,
  description,
  code,
  onRetry,
  retryLabel,
  retrying = false,
  retryingLabel,
  variant = "default",
  messages,
  className,
  ...props
}: ErrorStateProps) {
  const t = { ...defaultErrorStateMessages, ...messages };
  const resolvedTitle = title ?? t.title;
  const resolvedDescription = description ?? t.description;
  const resolvedRetryLabel = retryLabel ?? t.retryLabel;
  const resolvedRetryingLabel = retryingLabel ?? t.retryingLabel;
  const retryButton = onRetry && (
    <Button
      variant="outline"
      size="sm"
      onClick={onRetry}
      loading={retrying || undefined}
      disabled={retrying || undefined}
    >
      {!retrying && <RotateCcw aria-hidden="true" />}
      {retrying ? resolvedRetryingLabel : resolvedRetryLabel}
    </Button>
  );

  if (variant === "compact") {
    return (
      <div
        role="alert"
        data-slot="error-state"
        data-variant="compact"
        className={cn("flex w-full items-center gap-3 rounded-xl border p-4 text-left", className)}
        {...props}
      >
        <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0">
          <p data-slot="error-state-title" className="text-sm font-medium">{resolvedTitle}</p>
          {code && (
            <p data-slot="error-state-code" className="font-mono text-xs text-muted-foreground">
              {code}
            </p>
          )}
        </div>
        {retryButton && <div className="ml-auto shrink-0">{retryButton}</div>}
      </div>
    );
  }

  return (
    <Empty role="alert" data-slot="error-state" data-variant="default" className={className} {...props}>
      <EmptyMedia variant="icon" className="rounded-full bg-destructive/10 text-destructive">
        <CircleAlert aria-hidden="true" />
      </EmptyMedia>
      <EmptyTitle>{resolvedTitle}</EmptyTitle>
      <EmptyDescription>{resolvedDescription}</EmptyDescription>
      {code && (
        <span
          data-slot="error-state-code"
          className="inline-flex items-center rounded-md border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground"
        >
          {code}
        </span>
      )}
      {retryButton && <EmptyContent>{retryButton}</EmptyContent>}
    </Empty>
  );
}

export { ErrorState };
