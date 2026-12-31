import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type NoticeTone = "success" | "info" | "warning" | "error";

interface InlineNoticeProps {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<NoticeTone, string> = {
  success: "border-success/40 bg-success/10 text-foreground",
  info: "border-info/40 bg-info/10 text-foreground",
  warning: "border-warning/40 bg-warning/10 text-foreground",
  error: "border-destructive/40 bg-destructive/10 text-foreground",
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
