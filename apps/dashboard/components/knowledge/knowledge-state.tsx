"use client";

import type { RefObject } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n-provider";
import { knowledgeIssueFieldId } from "@/lib/knowledge-faq";
import type { ApiIssue } from "@/lib/types";

export function KnowledgeLoading({
  label,
  block = false,
}: {
  label: string;
  block?: boolean;
}) {
  return (
    <p
      role="status"
      aria-busy="true"
      className={
        block
          ? "rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground"
          : "text-sm text-muted-foreground"
      }
    >
      {label}
    </p>
  );
}

export function KnowledgeErrorState({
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

export function KnowledgeEmpty({ description }: { description: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border-subtle bg-inset p-5 text-center text-sm text-muted-foreground">
      {description}
    </div>
  );
}

export function KnowledgeErrorSummary({
  innerRef,
  issues,
}: {
  innerRef?: RefObject<HTMLDivElement | null>;
  issues: ApiIssue[];
}) {
  if (issues.length === 0) return null;

  function focusIssueField(fieldId: string) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    field.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });
    field.focus({ preventScroll: true });
  }

  return (
    <div ref={innerRef} tabIndex={-1} className="rounded-lg outline-none">
      <Alert variant="destructive">
        <AlertDescription>
          <ul className="grid list-disc gap-1 pl-4">
            {issues.map((issue, index) => {
              const fieldId = knowledgeIssueFieldId(issue.path);
              return (
                <li key={`${issue.path}:${issue.message}:${index}`}>
                  {fieldId ? (
                    <button
                      type="button"
                      className="text-left font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      onClick={() => focusIssueField(fieldId)}
                    >
                      {issue.path}: {issue.message}
                    </button>
                  ) : (
                    <span>
                      {issue.path}: {issue.message}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}
