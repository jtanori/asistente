import type { ReactNode } from "react";
import { AcmeSettingsShell } from "@/components/settings/acme-settings-shell";
import { AppShellProvider } from "@/components/app-shell-provider";
import { SessionGuardProvider } from "@/components/session-guard-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default function LegalSettingsLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <SessionGuardProvider appearance="acme">
        <UnsavedChangesProvider appearance="acme">
          <AcmeSettingsShell>{children}</AcmeSettingsShell>
        </UnsavedChangesProvider>
      </SessionGuardProvider>
    </AppShellProvider>
  );
}
