import { forwardRef } from "react";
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
        className={`error-box form-error-summary${className ? ` ${className}` : ""}`}
        role="alert"
        aria-label={ariaLabel}
      >
        {title ? (
          <p className="flush">
            <strong>{title}</strong>
          </p>
        ) : null}
        <ul>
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
