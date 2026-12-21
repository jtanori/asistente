"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/panel", label: "Panel" },
  { href: "/conversaciones", label: "Conversaciones" },
  { href: "/clientes", label: "Clientes" },
  { href: "/preguntas", label: "Preguntas frecuentes" },
  { href: "/configuracion", label: "Configuración" },
];

export default function Nav({ wordmark }: { wordmark: string }) {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- legacy starter app — kept for the platform preview; scheduled for removal (ADR-003, M7)
      window.location.href = "/login";
    }
  }

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/panel" className="wordmark">
          <span className="wordmark-full">{wordmark}</span>
          <span className="wordmark-short">Asistente</span>
        </Link>
        <nav className="nav-links" aria-label="Secciones">
          {LINKS.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`nav-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <button type="button" className="nav-logout" onClick={logout} disabled={pending}>
          {pending ? "Cargando…" : "Salir"}
        </button>
      </div>
    </header>
  );
}
