import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type NoticeTone = "success" | "info" | "warning" | "error";

interface InlineNoticeProps {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<NoticeTone, string> = {
  success: "border-success-border bg-success-soft text-foreground",
  info: "border-info-border bg-info-soft text-foreground",
  warning: "border-warning-border bg-warning-soft text-foreground",
  error: "border-destructive-border bg-destructive-soft text-foreground",
};

export function InlineNotice({
  tone = "info",
  children,
  className,
}: InlineNoticeProps) {
  const isError = tone === "error";
  return (
    <div
      className={cn(
        "inline-notice rounded-lg border p-3 text-sm",
        `inline-notice-${tone}`,
        TONE_CLASSES[tone],
        className,
      )}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
    >
      {children}
    </div>
  );
}
