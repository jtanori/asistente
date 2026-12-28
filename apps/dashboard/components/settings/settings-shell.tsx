"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";

export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAppShell();
  const { t } = useI18n();
  const isLegal = pathname === "/settings/legal" || pathname.startsWith("/settings/legal/");
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";

  return (
    <div className="settings-shell">
      <nav
        className="settings-shell-nav"
        aria-label={t("settings.shell.label")}
      >
        <Link
          href="/settings"
          className={`settings-shell-link${!isLegal ? " active" : ""}`}
          aria-current={!isLegal ? "page" : undefined}
        >
          {t("settings.title")}
        </Link>
        {canSeeLegal ? (
          <Link
            href="/settings/legal"
            className={`settings-shell-link${isLegal ? " active" : ""}`}
            aria-current={isLegal ? "page" : undefined}
          >
            {t("header.menu.legal")}
          </Link>
        ) : null}
      </nav>
      {children}
    </div>
  );
}
