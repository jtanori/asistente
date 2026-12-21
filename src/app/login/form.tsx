"use client";

import { useState } from "react";

export default function LoginForm() {
  const [username, setUsername] = useState("gerente");
  const [password, setPassword] = useState("playa1234");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (response.ok) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- legacy starter app — kept for the platform preview; scheduled for removal (ADR-003, M7)
        window.location.href = "/panel";
        return;
      }
      setError("No coinciden el usuario y la contraseña.");
      setPending(false);
    } catch {
      setError("No se pudo conectar con el servidor.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack-16">
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}

      <div>
        <label className="field-label" htmlFor="username">
          Usuario
        </label>
        <input
          id="username"
          className="input"
          value={username}
          autoComplete="username"
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>

      <div>
        <label className="field-label" htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          className="input"
          value={password}
          autoComplete="current-password"
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Cargando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
