import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  CONFIGURATION_BADGE_VARIANT,
  OPERATIONAL_BADGE_VARIANT,
  OWNERSHIP_DOT_CLASS,
  SEVERE_ALLERGY_BADGE_CLASS,
  type ConfigurationStatus,
  type OperationalTone,
  type OwnershipKind,
} from "@/lib/status";

export function OperationalStatusBadge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: OperationalTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Badge
      data-slot="operational-status-badge"
      variant={OPERATIONAL_BADGE_VARIANT[tone]}
      className={cn("rounded-md", className)}
    >
      {children}
    </Badge>
  );
}

export function ConfigurationStatusBadge({
  status,
  className,
  children,
}: {
  status: ConfigurationStatus;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Badge
      data-slot="configuration-status-badge"
      variant={CONFIGURATION_BADGE_VARIANT[status]}
      className={cn("rounded-md", className)}
    >
      {children}
    </Badge>
  );
}

export function SevereAllergyBadge({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <Badge
      data-slot="severe-allergy-badge"
      variant="destructiveSoft"
      className={cn(SEVERE_ALLERGY_BADGE_CLASS, className)}
    >
      {children}
    </Badge>
  );
}

export function OwnershipIndicator({
  kind,
  className,
  children,
}: {
  kind: OwnershipKind;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      data-slot="ownership-indicator"
      data-kind={kind}
      className={cn("inline-flex items-center gap-1.5 text-xs text-secondary-text", className)}
    >
      <span aria-hidden="true" className={OWNERSHIP_DOT_CLASS[kind]} />
      {children}
    </span>
  );
}

export function AttentionBanner({
  tone = "warning",
  title,
  children,
  className,
}: {
  tone?: "warning" | "danger" | "info" | "success";
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const variant =
    tone === "danger"
      ? "destructive"
      : tone === "warning"
        ? "warning"
        : tone === "info"
          ? "info"
          : "success";
  return (
    <Alert data-slot="attention-banner" data-tone={tone} variant={variant} className={className}>
      {title ? <AlertTitle>{title}</AlertTitle> : null}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
