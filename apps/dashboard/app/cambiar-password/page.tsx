"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { hardNavigate } from "@/lib/navigation";
import { LoadingState } from "@/components/ui";

/**
 * Forced first-login password change (B5). After a successful change the page
 * re-authenticates with the new credentials so the fresh cookie no longer
 * carries the `mustChangePassword` claim.
 *
 * The email arrives from the login screen as a query parameter and is read
 * during render (useSearchParams inside Suspense — no effect, no extra state).
 */
function ChangePasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const changed = await fetch("/api/backend/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, currentPassword, newPassword }),
      });

      if (!changed.ok) {
        const body = await changed.json().catch(() => null);
        if (changed.status === 422 && Array.isArray(body?.issues)) {
          setError(body.issues.map((issue: { message: string }) => issue.message).join(". "));
        } else {
          setError("No coincide la contraseña actual.");
        }
        setPending(false);
        return;
      }

      const session = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: newPassword }),
      });

      if (!session.ok) {
        setError("Contraseña actualizada, pero no se pudo iniciar sesión.");
        setPending(false);
        return;
      }

      // Hard navigation: the new session cookie was set by a Route Handler,
      // which does not invalidate the App Router cache (see lib/navigation.ts).
      hardNavigate("/");
    } catch {
      setError("No se pudo conectar con el servidor.");
      setPending(false);
    }
  }

  return (
    <main className="login-screen">
      <div className="login-card">
        <h1 className="section-title">Cambiar contraseña</h1>
        <p className="meta flush">Debes cambiar la contraseña antes de continuar.</p>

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
            <label className="label" htmlFor="current-password">
              Contraseña actual
            </label>
            <input
              id="current-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="new-password">
              Contraseña nueva
            </label>
            <input
              id="new-password"
              className="input"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Cargando…" : "Guardar"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function CambiarPasswordPage() {
  return (
    <Suspense fallback={<p className="loading">Cargando…</p>}>
      <ChangePasswordForm />
    </Suspense>
  );
}
