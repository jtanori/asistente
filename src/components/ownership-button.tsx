"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function OwnershipButton({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const owned = status === "persona";

  async function toggle() {
    setPending(true);
    try {
      await fetch(`/api/conversations/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: owned ? "release" : "take" }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button type="button" className="btn btn-primary" onClick={toggle} disabled={pending}>
      {pending ? "Cargando…" : owned ? "Devolver al asistente" : "Tomar conversación"}
    </button>
  );
}
