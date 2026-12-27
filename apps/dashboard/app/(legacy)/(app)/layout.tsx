"use client";

import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { useI18n } from "@/components/i18n-provider";
import { AppShellProvider } from "@/components/app-shell-provider";
import { SessionGuardProvider } from "@/components/session-guard-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <AppShellProvider>
      <SessionGuardProvider>
        <UnsavedChangesProvider>
          <a href="#contenido" className="skip-link">
            {t("app.skipLink")}
          </a>
          <AppHeader />
          <main id="contenido" tabIndex={-1} className="container page app-main">
            {children}
          </main>
        </UnsavedChangesProvider>
      </SessionGuardProvider>
    </AppShellProvider>
  );
}
