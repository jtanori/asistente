"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

export function HelpTip({
  label,
  title,
  children,
  moreHref,
  className,
}: {
  /** Accessible trigger name, e.g. "Ayuda sobre personalidad". */
  label: string;
  title: string;
  children: ReactNode;
  moreHref?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function closeAndFocus() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div
      ref={rootRef}
      data-slot="help-tip"
      className={cn("grid min-w-0 gap-2", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          closeAndFocus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        data-slot="help-tip-trigger"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        title={label}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-7 w-fit shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
      >
        <CircleHelp aria-hidden="true" className="size-4" />
      </button>
      {open ? (
        <div
          id={panelId}
          data-slot="help-tip-panel"
          role="region"
          aria-label={title}
          className="grid max-w-xl min-w-0 gap-1.5 rounded-lg border border-info/40 bg-info/10 p-3 text-xs leading-relaxed text-foreground motion-reduce:transition-none"
        >
          <p className="font-medium">{title}</p>
          <div className="grid gap-1 text-muted-foreground">{children}</div>
          {moreHref ? (
            <Link
              href={moreHref}
              className="w-fit font-medium text-primary underline underline-offset-2"
            >
              {t("help.more")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
