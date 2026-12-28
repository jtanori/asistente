"use client";

import type { ReactNode } from "react";
import { WasistantShell } from "@/components/shell/wasistant-shell";
import { AppShellProvider } from "@/components/app-shell-provider";
import { SessionGuardProvider } from "@/components/session-guard-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <SessionGuardProvider>
        <UnsavedChangesProvider>
          <WasistantShell>
            <div className="container page app-main">{children}</div>
          </WasistantShell>
        </UnsavedChangesProvider>
      </SessionGuardProvider>
    </AppShellProvider>
  );
}
