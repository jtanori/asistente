"use client";

import { useCallback, useEffect, useState } from "react";
import { api, messageFromBody } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Summary } from "@/lib/types";

const STATS: Array<{ key: keyof Summary; label: string }> = [
  { key: "openConversations", label: "Conversaciones abiertas" },
  { key: "automatedConversations", label: "Con el asistente" },
  { key: "activeHandoffs", label: "Handoffs activos" },
  { key: "newLeads", label: "Clientes nuevos" },
  { key: "failedMessages", label: "Mensajes fallidos" },
];

export default function PanelPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Summary>("dashboard/summary")
      .then((data) => {
        setSummary(data);
        setError(null);
      })
      .catch((cause: unknown) => setError(messageFromBody(cause, "No se pudo cargar el panel.")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="stack">
        <h1 className="page-title">Panel</h1>
        <div className="error-box" role="alert">
          {error}
        </div>
      </div>
    );
  }

  if (!summary) {
    return <p className="loading">Cargando…</p>;
  }

  return (
    <div className="stack">
      <h1 className="page-title">Panel</h1>

      <div className="stats">
        {STATS.map((stat) => (
          <div className="stat" key={stat.key}>
            <div className="stat-value">{summary[stat.key] as number}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      <p className="meta flush">
        Último evento: {formatDateTime(summary.lastEventAt)}
      </p>
    </div>
  );
}
