"use client";

import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { AppShellProvider } from "@/components/app-shell-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <AppHeader />
      <main id="contenido" className="container page app-main">
        {children}
      </main>
    </AppShellProvider>
  );
}
