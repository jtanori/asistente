"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Composer({ id }: { id: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "No se pudo enviar el mensaje.");
        setPending(false);
        return;
      }
      setBody("");
      router.refresh();
    } catch {
      setError("No se pudo enviar el mensaje.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack-16">
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
      <form className="composer" onSubmit={send}>
        <label className="field-label" htmlFor="mensaje" style={{ position: "absolute", left: "-9999px" }}>
          Mensaje
        </label>
        <textarea
          id="mensaje"
          className="textarea"
          rows={2}
          placeholder="Escribe tu respuesta"
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={pending || !body.trim()}>
          {pending ? "Cargando…" : "Enviar"}
        </button>
      </form>
    </div>
  );
}
