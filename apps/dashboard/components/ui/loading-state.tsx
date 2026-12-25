"use client";

import { useI18n } from "@/components/i18n-provider";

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
      className={`loading loading-${variant}${className ? ` ${className}` : ""}`}
      role="status"
      aria-busy="true"
    >
      {label ?? t("common.loading")}
    </p>
  );
}
