"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { hardNavigate } from "@/lib/navigation";

const LINKS = [
  { href: "/", label: "Panel" },
  { href: "/conversations", label: "Conversaciones" },
  { href: "/leads", label: "Clientes" },
  { href: "/knowledge", label: "Conocimiento" },
  { href: "/settings", label: "Configuración" },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      // Hard navigation: the cleared cookie must be seen by middleware on a
      // fresh document request (see lib/navigation.ts).
      hardNavigate("/login");
    }
  }

  return (
    <>
      <header className="topnav">
        <div className="topnav-inner">
          <Link href="/" className="wordmark">
            <span className="wordmark-full">Asistente — Casa Pelícano</span>
            <span className="wordmark-short">Asistente</span>
          </Link>

          <nav className="nav-links" aria-label="Secciones">
            {LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);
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

      <main className="container page">{children}</main>
    </>
  );
}
