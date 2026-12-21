"use client";

import { useCallback, useEffect, useState } from "react";
import { api, messageFromBody } from "@/lib/api";
import { formatDateTime, INTENT_LABELS, LEAD_STATUS_LABELS } from "@/lib/format";
import type { Lead } from "@/lib/types";

function payloadText(payload: Record<string, unknown>): string {
  return Object.entries(payload)
    .map(([key, value]) => {
      const rendered = Array.isArray(value) ? value.join(", ") : String(value);
      return `${key}: ${rendered}`;
    })
    .join(" · ");
}

export default function LeadsPage() {
  const [items, setItems] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ leads: Lead[] }>("leads")
      .then((data) => {
        setItems(data.leads);
        setError(null);
      })
      .catch((cause: unknown) =>
        setError(messageFromBody(cause, "No se pudieron cargar los clientes.")),
      );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function changeStatus(id: string, status: string) {
    try {
      await api(`leads/${id}`, { method: "PATCH", body: { status } });
      load();
    } catch (cause) {
      setError(messageFromBody(cause, "No se pudo actualizar el estado."));
    }
  }

  if (error) {
    return (
      <div className="stack">
        <h1 className="page-title">Clientes</h1>
        <div className="error-box" role="alert">
          {error}
        </div>
      </div>
    );
  }

  if (!items) {
    return <p className="loading">Cargando…</p>;
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="page-title">Clientes</h1>
        <span className="meta">{items.length} en total</span>
      </div>

      {items.length === 0 ? (
        <p className="empty">
          Aún no hay clientes. Cuando el asistente tome los datos de un mensaje aparecerán aquí.
        </p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Tipo</th>
                <th scope="col">Detalle</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {items.map((lead) => {
                const intent = typeof lead.payload.intent === "string" ? lead.payload.intent : "";
                return (
                  <tr key={lead.id}>
                    <td className="muted">{formatDateTime(lead.createdAt)}</td>
                    <td>{INTENT_LABELS[intent] ?? "Consulta"}</td>
                    <td className="muted">
                      <div className="cell-stack">
                        <span>{lead.contactName ?? "Sin nombre"}</span>
                        <span className="meta">{payloadText(lead.payload)}</span>
                      </div>
                    </td>
                    <td>
                      <select
                        className="select select-status"
                        value={lead.status}
                        aria-label="Estado del cliente"
                        onChange={(event) => changeStatus(lead.id, event.target.value)}
                      >
                        {Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
