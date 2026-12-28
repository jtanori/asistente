import type { ReactNode } from "react";
import { SettingsShell } from "@/components/settings/settings-shell";

export default function SettingsRouteLayout({ children }: { children: ReactNode }) {
  return <SettingsShell>{children}</SettingsShell>;
}
