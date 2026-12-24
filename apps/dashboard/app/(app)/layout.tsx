"use client";

import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { AppShellProvider } from "@/components/app-shell-provider";
import { SessionGuardProvider } from "@/components/session-guard-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <SessionGuardProvider>
        <UnsavedChangesProvider>
          <a href="#contenido" className="skip-link">
            Saltar al contenido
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
