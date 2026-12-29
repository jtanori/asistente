"use client";

import { usePathname } from "next/navigation";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

/**
 * Shared Settings top navigation used by Settings root and Legal content so
 * both routes keep the same section shell and active state.
 */
export function SettingsTabsNav() {
  const pathname = usePathname();
  const { user } = useAppShell();
  const { t } = useI18n();
  const isLegal =
    pathname === "/settings/legal" || pathname.startsWith("/settings/legal/");
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";

  const linkClass = (active: boolean) =>
    cn(
      "rounded-md px-3 py-2 text-sm transition-colors motion-reduce:transition-none",
      active
        ? "bg-accent font-medium text-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-foreground",
    );

  return (
    <nav
      aria-label={t("settings.shell.label")}
      data-slot="settings-tabs-nav"
      className="flex flex-wrap items-center gap-1 border-b border-border pb-2"
    >
      <Link
        href="/settings"
        aria-current={!isLegal ? "page" : undefined}
        className={linkClass(!isLegal)}
      >
        {t("settings.title")}
      </Link>
      {canSeeLegal ? (
        <Link
          href="/settings/legal"
          aria-current={isLegal ? "page" : undefined}
          className={linkClass(isLegal)}
        >
          {t("header.menu.legal")}
        </Link>
      ) : null}
    </nav>
  );
}
