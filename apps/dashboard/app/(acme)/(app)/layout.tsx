import type { ReactNode } from "react";
import { AcmeAppShell } from "@/components/home/acme-app-shell";
import { AppShellProvider } from "@/components/app-shell-provider";
import { SessionGuardProvider } from "@/components/session-guard-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default function AcmeAppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <SessionGuardProvider appearance="acme">
        <UnsavedChangesProvider appearance="acme">
          <AcmeAppShell>{children}</AcmeAppShell>
        </UnsavedChangesProvider>
      </SessionGuardProvider>
    </AppShellProvider>
  );
}
