"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";
import { useAppShell } from "./app-shell-provider";
import { useUnsavedChanges } from "./unsaved-changes-provider";
import { logoutAndRedirect } from "@/lib/logout";
import { HealthIndicator } from "./health-indicator";

const DESTINATIONS: ReadonlyArray<{ href: string; labelKey: MessageKey }> = [
  { href: "/", labelKey: "nav.home" },
  { href: "/inbox", labelKey: "nav.inbox" },
  { href: "/assistant", labelKey: "nav.assistant" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { user } = useAppShell();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { confirmDiscard } = useUnsavedChanges();
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const wordmark = user?.tenantName?.trim() || "Wasistant";
  const passwordHref = user?.email
    ? `/cambiar-password?email=${encodeURIComponent(user.email)}`
    : "/cambiar-password";

  function logout() {
    if (loggingOut) return;
    setMenuOpen(false);
    confirmDiscard(() => {
      setLoggingOut(true);
      void logoutAndRedirect();
    });
  }

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    function onPointerDown(event: MouseEvent) {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [menuOpen]);

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/" className="wordmark" aria-label={t("header.wordmarkAria", { name: wordmark })}>
            {wordmark}
          </Link>

          <nav className="app-nav" aria-label={t("nav.sections")}>
            {DESTINATIONS.map((destination) => {
              const active = isActive(pathname, destination.href);
              return (
                <Link
                  key={destination.href}
                  href={destination.href}
                  className={`nav-link${active ? " active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {t(destination.labelKey)}
                </Link>
              );
            })}
          </nav>

          <HealthIndicator />

          <div className="account-menu" ref={menuContainerRef}>
            <button
              ref={menuButtonRef}
              type="button"
              className="account-button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="account-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {t("header.account")}
            </button>

            {menuOpen ? (
              <div id="account-menu" className="account-dropdown" role="menu">
                {user ? (
                  <div className="account-summary">
                    <div className="account-name">{user.fullName}</div>
                    <div className="account-email">{user.email}</div>
                  </div>
                ) : null}
                <Link
                  href="/settings#cuenta"
                  role="menuitem"
                  className="account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("header.menu.settings")}
                </Link>
                <Link
                  href={passwordHref}
                  role="menuitem"
                  className="account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("header.menu.password")}
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="account-item account-logout"
                  disabled={loggingOut}
                  onClick={logout}
                >
                  {loggingOut ? t("header.menu.loggingOut") : t("header.menu.logout")}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <nav className="bottom-nav" aria-label={t("nav.main")}>
        {DESTINATIONS.map((destination) => {
          const active = isActive(pathname, destination.href);
          return (
            <Link
              key={destination.href}
              href={destination.href}
              className={`bottom-nav-link${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {t(destination.labelKey)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
