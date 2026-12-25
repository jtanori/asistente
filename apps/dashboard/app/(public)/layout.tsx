"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n } from "@/components/i18n-provider";

/**
 * Layout de las páginas públicas (legales). No usa el layout (app), que
 * muestra navegación de operador y botón de salida: un visitante sin sesión
 * solo ve el contenido y enlaces entre las páginas legales.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="container page legal">
      {children}
      <hr className="hairline" />
      <nav className="legal-nav" aria-label={t("legal.nav.label")}>
        <Link href="/privacy-policy">{t("link.privacy")}</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/terms">{t("link.terms")}</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/data-rights">{t("link.dataRights")}</Link>
      </nav>
    </main>
  );
}
