import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import type { ApiIssue } from "@/lib/types";

interface FormErrorSummaryProps {
  issues: ApiIssue[];
  title?: string;
  ariaLabel?: string;
  formatIssue?: (issue: ApiIssue) => string;
  className?: string;
}

export const FormErrorSummary = forwardRef<HTMLDivElement, FormErrorSummaryProps>(
  function FormErrorSummary(
    { issues, title, ariaLabel, formatIssue, className },
    ref,
  ) {
    if (issues.length === 0) return null;
    return (
      <div
        ref={ref}
        tabIndex={-1}
        className={cn(
          "error-box form-error-summary grid gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground outline-none",
          className,
        )}
        role="alert"
        aria-label={ariaLabel}
      >
        {title ? (
          <p>
            <strong>{title}</strong>
          </p>
        ) : null}
        <ul className="grid list-disc gap-1 pl-5">
          {issues.map((issue, index) => (
            <li key={`${issue.path}:${issue.message}:${index}`}>
              {formatIssue ? formatIssue(issue) : `${issue.path}: ${issue.message}`}
            </li>
          ))}
        </ul>
      </div>
    );
  },
);
