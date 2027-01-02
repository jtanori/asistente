export type OperationalTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "brand";

export type OperationalBadgeVariant =
  | "secondarySoft"
  | "successSoft"
  | "warningSoft"
  | "destructiveSoft"
  | "infoSoft"
  | "defaultSoft";

export type ConfigurationStatus = "production" | "draft" | "unsaved" | "error";
export type OwnershipKind = "assistant" | "attention" | "human";

export const OPERATIONAL_BADGE_VARIANT: Record<OperationalTone, OperationalBadgeVariant> = {
  neutral: "secondarySoft",
  success: "successSoft",
  warning: "warningSoft",
  danger: "destructiveSoft",
  info: "infoSoft",
  brand: "defaultSoft",
};

export const CONFIGURATION_BADGE_VARIANT: Record<ConfigurationStatus, OperationalBadgeVariant> = {
  production: "successSoft",
  draft: "warningSoft",
  unsaved: "warningSoft",
  error: "destructiveSoft",
};

export const OWNERSHIP_DOT_CLASS: Record<OwnershipKind, string> = {
  assistant: "size-2 shrink-0 rounded-full bg-info",
  attention: "size-2 shrink-0 rounded-full bg-warning",
  human: "size-2 shrink-0 rounded-full bg-human",
};

export const OWNER_DOT_CLASS: Record<string, string> = {
  automated: OWNERSHIP_DOT_CLASS.assistant,
  handoff_requested: OWNERSHIP_DOT_CLASS.attention,
  human_owned: OWNERSHIP_DOT_CLASS.human,
};

export const SEVERE_ALLERGY_BADGE_CLASS =
  "rounded-md border-destructive-border bg-destructive-soft text-destructive-soft-foreground";

export function ownershipKindForOwner(owner: string): OwnershipKind {
  if (owner === "human_owned") return "human";
  if (owner === "handoff_requested") return "attention";
  return "assistant";
}
