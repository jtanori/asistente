import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Layout de las páginas públicas (legales). No usa el layout (app), que
 * muestra navegación de operador y botón de salida: un visitante sin sesión
 * solo ve el contenido y enlaces entre las páginas legales.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <main className="container page legal">
      {children}
      <hr className="hairline" />
      <nav className="legal-nav" aria-label="Páginas legales">
        <Link href="/privacy-policy">Privacidad</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/terms">Términos</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/data-rights">Tus derechos</Link>
      </nav>
    </main>
  );
}
