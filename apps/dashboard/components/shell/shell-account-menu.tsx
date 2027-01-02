"use client";

import { useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { useUnsavedChanges } from "@/components/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAndRedirect } from "@/lib/logout";
import { ChevronDown, CircleHelp, KeyRound, LogOut, Settings } from "lucide-react";

function initialsFor(name: string | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "W";
  return parts
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export function ShellAccountMenu() {
  const { t } = useI18n();
  const { user } = useAppShell();
  const { confirmDiscard } = useUnsavedChanges();
  const [loggingOut, setLoggingOut] = useState(false);
  const passwordHref = user?.email
    ? `/cambiar-password?email=${encodeURIComponent(user.email)}`
    : "/cambiar-password";
  const initials = initialsFor(user?.fullName ?? user?.tenantName);
  const displayName = user?.fullName?.trim() || t("header.account");

  function logout() {
    if (loggingOut) return;
    confirmDiscard(() => {
      setLoggingOut(true);
      void logoutAndRedirect();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("header.account")}
          className="max-w-44 gap-2 border border-border bg-card px-2 text-foreground hover:bg-hover hover:text-foreground"
        >
          <span
            aria-hidden="true"
            className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground"
          >
            {initials}
          </span>
          <span className="hidden truncate sm:inline">{displayName}</span>
          <ChevronDown aria-hidden="true" className="hidden size-3.5 sm:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="grid gap-0.5 py-2 text-foreground">
          <span className="truncate text-sm font-medium">
            {user?.fullName?.trim() || t("header.account")}
          </span>
          {user?.email ? (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {user.email}
            </span>
          ) : null}
          {user?.tenantName ? (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {user.tenantName}
            </span>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/help" className="flex items-center gap-2">
            <CircleHelp aria-hidden="true" />
            {t("nav.help")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings#cuenta" className="flex items-center gap-2">
            <Settings aria-hidden="true" />
            {t("header.menu.settings")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={passwordHref} className="flex items-center gap-2">
            <KeyRound aria-hidden="true" />
            {t("header.menu.password")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={loggingOut}
          onSelect={(event) => {
            event.preventDefault();
            logout();
          }}
        >
          <LogOut aria-hidden="true" />
          {loggingOut ? t("header.menu.loggingOut") : t("header.menu.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
