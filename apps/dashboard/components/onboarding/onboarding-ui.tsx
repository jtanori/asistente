"use client";

import { forwardRef, type ReactNode } from "react";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { OnboardingStepStatus } from "@/lib/onboarding-progress";
import type { ApiIssue } from "@/lib/types";

type NoticeTone = "success" | "info" | "warning" | "error";

const ALERT_VARIANTS: Record<NoticeTone, "success" | "info" | "warning" | "destructive"> = {
  success: "success",
  info: "info",
  warning: "warning",
  error: "destructive",
};

const STATUS_LABEL_KEYS: Record<OnboardingStepStatus, MessageKey> = {
  complete: "onboarding.status.complete",
  pending: "onboarding.status.pending",
  attention: "onboarding.status.attention",
  optional: "onboarding.status.optional",
  unavailable: "onboarding.status.unavailable",
};

const STATUS_BADGE_VARIANTS: Record<
  OnboardingStepStatus,
  "success" | "secondary" | "warning" | "info" | "outline"
> = {
  complete: "success",
  pending: "secondary",
  attention: "warning",
  optional: "outline",
  unavailable: "info",
};

export function statusLabelFor(status: OnboardingStepStatus, t: Translator): string {
  return t(STATUS_LABEL_KEYS[status]);
}

export function StatusBadge({
  status,
  t,
  className,
}: {
  status: OnboardingStepStatus;
  t: Translator;
  className?: string;
}) {
  return (
    <Badge variant={STATUS_BADGE_VARIANTS[status]} className={className}>
      {statusLabelFor(status, t)}
    </Badge>
  );
}

export function OnboardingFieldError({
  id,
  message,
}: {
  id: string;
  message?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  );
}

export function OnboardingNotice({
  tone = "info",
  children,
}: {
  tone?: NoticeTone;
  children: ReactNode;
}) {
  return (
    <Alert variant={ALERT_VARIANTS[tone]}>
      <AlertDescription className="text-sm text-foreground [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_p]:leading-relaxed">
        {children}
      </AlertDescription>
    </Alert>
  );
}

interface OnboardingErrorSummaryProps {
  issues: ApiIssue[];
  title?: string;
  ariaLabel?: string;
  formatIssue?: (issue: ApiIssue) => string;
  className?: string;
}

export const OnboardingErrorSummary = forwardRef<
  HTMLDivElement,
  OnboardingErrorSummaryProps
>(function OnboardingErrorSummary(
  { issues, title, ariaLabel, formatIssue, className },
  ref,
) {
  if (issues.length === 0) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-label={ariaLabel}
      className={`rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring${
        className ? ` ${className}` : ""
      }`}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {issues.map((issue, index) => (
          <li key={`${issue.path}:${issue.message}:${index}`}>
            {formatIssue
              ? formatIssue(issue)
              : `${issue.path}: ${issue.message}`}
          </li>
        ))}
      </ul>
    </div>
  );
});

export function OnboardingLoading({
  label,
  className,
}: {
  label?: string;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <div
      role="status"
      aria-busy="true"
      className={`flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground${
        className ? ` ${className}` : ""
      }`}
    >
      <Spinner aria-hidden="true" className="size-4" />
      <span>{label ?? t("common.loading")}</span>
    </div>
  );
}

export function OnboardingLoadingBlock() {
  const { t } = useI18n();
  return (
    <main className="grid min-h-svh place-items-center bg-background p-4 text-foreground">
      <OnboardingLoading label={t("onboarding.loading")} />
    </main>
  );
}

export function OnboardingErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  return (
    <Alert variant="destructive">
      <AlertDescription className="text-sm text-foreground">
        {message}
      </AlertDescription>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2 w-fit"
          onClick={onRetry}
        >
          {t("common.retry")}
        </Button>
      ) : null}
    </Alert>
  );
}

export function UnsupportedBlock({
  title,
  description,
  badgeLabel,
  children,
}: {
  title: string;
  description: string;
  badgeLabel: string;
  children?: ReactNode;
}) {
  return (
    <section
      data-disabled="true"
      className="grid gap-2 rounded-xl border border-dashed border-border bg-muted/40 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <Badge variant="outline">{badgeLabel}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}
