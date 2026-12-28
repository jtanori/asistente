"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";

const DESTINATIONS: ReadonlyArray<{ href: string; labelKey: MessageKey }> = [
  { href: "/", labelKey: "nav.home" },
  { href: "/inbox", labelKey: "nav.inbox" },
  { href: "/assistant", labelKey: "nav.assistant" },
  { href: "/settings", labelKey: "settings.title" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AcmeAppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAppShell();
  const { t } = useI18n();
  const wordmark = user?.tenantName?.trim() || "Wasistant";

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="text-sm font-semibold text-foreground"
            aria-label={t("header.wordmarkAria", { name: wordmark })}
          >
            {wordmark}
          </Link>
          <nav
            aria-label={t("nav.sections")}
            className="flex max-w-full items-center gap-1 overflow-x-auto"
          >
            {DESTINATIONS.map((destination) => {
              const active = isActive(pathname, destination.href);
              return (
                <Link
                  key={destination.href}
                  href={destination.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "whitespace-nowrap rounded-md bg-accent px-3 py-2 text-sm font-medium text-foreground"
                      : "whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                  }
                >
                  {t(destination.labelKey)}
                </Link>
              );
            })}
          </nav>
          <Link
            href="/settings#cuenta"
            className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {t("header.account")}
          </Link>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="w-full">
        {children}
      </main>
    </div>
  );
}
