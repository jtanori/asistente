"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { WasistantShell } from "@/components/shell/wasistant-shell";
import { cn } from "@/lib/utils";

export function AcmeSettingsShell({
  children,
  defaultOpen = true,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const pathname = usePathname();
  const { user } = useAppShell();
  const { t } = useI18n();
  const isLegal =
    pathname === "/settings/legal" || pathname.startsWith("/settings/legal/");
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";

  const navLinkClass = (active: boolean) =>
    cn(
      "rounded-md px-3 py-2 text-sm transition-colors motion-reduce:transition-none",
      active
        ? "bg-accent font-medium text-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-foreground",
    );

  return (
    <WasistantShell defaultOpen={defaultOpen}>
      <div className="mx-auto w-full max-w-5xl px-4 py-8">
        <nav
          aria-label={t("settings.shell.label")}
          className="mb-6 flex flex-wrap items-center gap-1 border-b border-border pb-3"
        >
          <Link
            href="/settings"
            aria-current={!isLegal ? "page" : undefined}
            className={navLinkClass(!isLegal)}
          >
            {t("settings.title")}
          </Link>
          {canSeeLegal ? (
            <Link
              href="/settings/legal"
              aria-current={isLegal ? "page" : undefined}
              className={navLinkClass(isLegal)}
            >
              {t("header.menu.legal")}
            </Link>
          ) : null}
        </nav>
        {children}
      </div>
    </WasistantShell>
  );
}
