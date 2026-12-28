"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";
import { clearAllKnowledgeDrafts } from "@/lib/knowledge-draft";
import { hardNavigate } from "@/lib/navigation";
import { useAppShell } from "./app-shell-provider";
import { HealthIndicator } from "./health-indicator";
import { useUnsavedChanges } from "./unsaved-changes-provider";

const DESTINATIONS: ReadonlyArray<{ href: string; labelKey: MessageKey }> = [
  { href: "/inbox", labelKey: "nav.inbox" },
  { href: "/asistente", labelKey: "nav.assistant" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useI18n();
  const { user } = useAppShell();
  const { confirmDiscard } = useUnsavedChanges();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const wordmark = user?.tenantName?.trim() || "Wasistant";
  const passwordHref = user?.email
    ? `/cambiar-password?email=${encodeURIComponent(user.email)}`
    : "/cambiar-password";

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

  async function performLogout() {
    clearAllKnowledgeDrafts();
    setLoggingOut(true);
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      // The form stays editable while /api/logout is pending; clear any draft
      // written during that window immediately before leaving.
      clearAllKnowledgeDrafts();
      hardNavigate("/login");
    }
  }

  function logout() {
    setMenuOpen(false);
    confirmDiscard(() => {
      void performLogout();
    });
  }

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

                <div
                  className="account-language"
                  role="group"
                  aria-label={t("header.language")}
                >
                  <span className="account-language-label">{t("header.language")}</span>
                  <div className="account-language-options">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={locale === "es"}
                      className="account-item account-language-option"
                      onClick={() => setLocale("es")}
                    >
                      {t("language.es")}
                    </button>
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={locale === "en"}
                      className="account-item account-language-option"
                      onClick={() => setLocale("en")}
                    >
                      {t("language.en")}
                    </button>
                  </div>
                </div>

                <Link
                  href={passwordHref}
                  role="menuitem"
                  className="account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("header.menu.password")}
                </Link>
                <Link
                  href="/privacy-policy"
                  role="menuitem"
                  className="account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("link.privacy")}
                </Link>
                <Link
                  href="/terms"
                  role="menuitem"
                  className="account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("link.terms")}
                </Link>
                <Link
                  href="/data-rights"
                  role="menuitem"
                  className="account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("header.menu.dataRights")}
                </Link>
                {user?.platformRole ? (
                  <Link
                    href="/settings/legal"
                    role="menuitem"
                    className="account-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("header.menu.legal")}
                  </Link>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  className="account-item account-logout"
                  onClick={logout}
                  disabled={loggingOut}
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
