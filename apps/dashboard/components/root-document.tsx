import type { ReactNode } from "react";
import { I18nProvider } from "@/components/i18n-provider";

export function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
