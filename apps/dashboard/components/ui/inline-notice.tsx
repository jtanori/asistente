import type { ReactNode } from "react";

type NoticeTone = "success" | "info" | "warning" | "error";

interface InlineNoticeProps {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
}

export function InlineNotice({
  tone = "info",
  children,
  className,
}: InlineNoticeProps) {
  const isError = tone === "error";
  const classes = [
    isError ? "error-box" : "inline-notice",
    isError ? "inline-notice" : "",
    tone === "success" ? "notice" : "",
    `inline-notice-${tone}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
    >
      {children}
    </div>
  );
}
