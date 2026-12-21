"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function KnowledgeActions({
  id,
  archived,
  filter,
}: {
  id: string;
  archived: boolean;
  filter: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function toggleArchive() {
    setPending(true);
    try {
      await fetch(`/api/knowledge/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !archived }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="row" style={{ gap: 16 }}>
      <Link href={`/preguntas?estado=${filter}&editar=${id}`}>Editar</Link>
      <button type="button" className="btn-text" onClick={toggleArchive} disabled={pending}>
        {pending ? "Cargando…" : archived ? "Restaurar" : "Archivar"}
      </button>
    </span>
  );
}
