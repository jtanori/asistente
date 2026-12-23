"use client";

import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { AppShellProvider } from "@/components/app-shell-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <UnsavedChangesProvider>
        <AppHeader />
        <main id="contenido" className="container page app-main">
          {children}
        </main>
      </UnsavedChangesProvider>
    </AppShellProvider>
  );
}
