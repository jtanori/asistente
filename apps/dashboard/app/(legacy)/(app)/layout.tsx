import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { WasistantShell } from "@/components/shell/wasistant-shell";
import {
  parseSidebarOpen,
  SIDEBAR_STATE_COOKIE,
} from "@/lib/sidebar-state";
import { AppShellProvider } from "@/components/app-shell-provider";
import { SessionGuardProvider } from "@/components/session-guard-provider";
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const defaultOpen = parseSidebarOpen(
    cookieStore.get(SIDEBAR_STATE_COOKIE)?.value,
  );
  return (
    <AppShellProvider>
      <SessionGuardProvider>
        <UnsavedChangesProvider>
          <WasistantShell defaultOpen={defaultOpen}>
            <div className="container page app-main">{children}</div>
          </WasistantShell>
        </UnsavedChangesProvider>
      </SessionGuardProvider>
    </AppShellProvider>
  );
}
