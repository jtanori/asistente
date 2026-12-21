"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RetryButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function retry() {
    setPending(true);
    try {
      await fetch(`/api/messages/${id}/retry`, { method: "POST" });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button type="button" className="btn-text retry" onClick={retry} disabled={pending}>
      {pending ? "Cargando…" : "Reintentar"}
    </button>
  );
}
