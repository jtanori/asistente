"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";

export function AcmeSettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAppShell();
  const { t } = useI18n();
  const isLegal =
    pathname === "/settings/legal" || pathname.startsWith("/settings/legal/");
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";
  const wordmark = user?.tenantName?.trim() || "Wasistant";

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/inbox"
            className="text-sm font-semibold text-foreground"
            aria-label={t("header.wordmarkAria", { name: wordmark })}
          >
            {wordmark}
          </Link>
          <nav
            aria-label={t("settings.shell.label")}
            className="flex items-center gap-1"
          >
            <Link
              href="/settings"
              aria-current={!isLegal ? "page" : undefined}
              className={
                !isLegal
                  ? "rounded-md bg-accent px-3 py-2 text-sm font-medium text-foreground"
                  : "rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
              }
            >
              {t("settings.title")}
            </Link>
            {canSeeLegal ? (
              <Link
                href="/settings/legal"
                aria-current={isLegal ? "page" : undefined}
                className={
                  isLegal
                    ? "rounded-md bg-accent px-3 py-2 text-sm font-medium text-foreground"
                    : "rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                }
              >
                {t("header.menu.legal")}
              </Link>
            ) : null}
          </nav>
        </div>
      </header>
      <main
        id="contenido"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl px-4 py-8"
      >
        {children}
      </main>
    </div>
  );
}
