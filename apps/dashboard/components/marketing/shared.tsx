import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const marketingSectionPad = "px-4 sm:px-8";
export const marketingSectionContainer = "mx-auto w-full max-w-7xl";
export const marketingSectionNarrow = "mx-auto w-full max-w-4xl";

export function MarketingNavLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  if (href.startsWith("#")) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function WhatsAppExternalLink({
  href,
  children,
  className,
  variant = "primary",
}: {
  href: string | null;
  children: ReactNode;
  className?: string;
  variant?: "primary" | "outline" | "light-outline";
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-base font-semibold transition-colors",
        variant === "primary" &&
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover",
        variant === "outline" &&
          "border border-border bg-card text-foreground hover:bg-muted",
        variant === "light-outline" &&
          "border border-background/40 bg-foreground/45 text-background hover:bg-foreground/65",
        className,
      )}
    >
      {children}
    </a>
  );
}
