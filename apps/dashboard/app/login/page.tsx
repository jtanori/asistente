"use client";

import Link from "next/link";
import { useState } from "react";
import { hardNavigate } from "@/lib/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("owner@demo.local");
  const [password, setPassword] = useState("demo1234!");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        if (response.status === 429) {
          setError("Demasiados intentos. Espera un minuto e inténtalo de nuevo.");
        } else if (response.status >= 500 || body?.error === "upstream_unavailable") {
          setError("No se pudo conectar con el servidor.");
        } else {
          setError("No coincide el correo o la contraseña.");
        }
        setPending(false);
        return;
      }

      const data = (await response.json().catch(() => null)) as {
        mustChangePassword?: boolean;
      } | null;

      // The API blocks every /api call until the password changes, so go
      // there directly instead of loading the Panel and bouncing off a 403.
      // Hard navigation: the cookie was set by a Route Handler, which does not
      // invalidate the App Router cache (see lib/navigation.ts).
      if (data?.mustChangePassword) {
        hardNavigate(`/cambiar-password?email=${encodeURIComponent(email)}`);
        return;
      }

      hardNavigate("/");
    } catch {
      setError("No se pudo conectar con el servidor.");
      setPending(false);
    }
  }

  return (
    <main className="login-screen">
      <div className="login-card">
        <h1 className="section-title">Iniciar sesión</h1>

        <form onSubmit={submit} className="stack">
          {error ? (
            <p className="error-box" role="alert">
              {error}
            </p>
          ) : null}

          <div className="field">
            <label className="label" htmlFor="email">
              Correo
            </label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">
              Contraseña
            </label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Cargando…" : "Iniciar sesión"}
          </button>
        </form>

        <p className="login-legal">
          <Link href="/privacy-policy">Privacidad</Link>
          <span aria-hidden="true"> · </span>
          <Link href="/terms">Términos</Link>
          <span aria-hidden="true"> · </span>
          <Link href="/data-rights">Tus derechos</Link>
        </p>
      </div>
    </main>
  );
}
