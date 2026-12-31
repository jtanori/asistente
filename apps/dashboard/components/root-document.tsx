import type { ReactNode } from "react";
import { I18nProvider } from "@/components/i18n-provider";

export function RootDocument({
  children,
  lang = "es",
  withI18n = true,
}: {
  children: ReactNode;
  lang?: string;
  withI18n?: boolean;
}) {
  return (
    <html lang={lang}>
      <body>{withI18n ? <I18nProvider>{children}</I18nProvider> : children}</body>
    </html>
  );
}
