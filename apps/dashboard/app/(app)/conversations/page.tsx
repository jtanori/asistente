"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, messageFromBody } from "@/lib/api";
import { formatDateTime, OWNER_DOT_CLASS, OWNER_LABELS } from "@/lib/format";
import type { ConversationListItem } from "@/lib/types";

const FILTERS = [
  { value: "", label: "Todas" },
  { value: "automated", label: "Asistente" },
  { value: "handoff_requested", label: "Handoff solicitado" },
  { value: "human_owned", label: "Persona" },
];

export default function ConversationsPage() {
  const [owner, setOwner] = useState("");
  const [items, setItems] = useState<ConversationListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const query = owner ? `conversations?owner=${owner}` : "conversations";
    api<{ conversations: ConversationListItem[] }>(query)
      .then((data) => {
        setItems(data.conversations);
        setError(null);
      })
      .catch((cause: unknown) =>
        setError(messageFromBody(cause, "No se pudieron cargar las conversaciones.")),
      );
  }, [owner]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="stack">
        <h1 className="page-title">Conversaciones</h1>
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
        <h1 className="page-title">Conversaciones</h1>
        <div className="row">
          <label className="meta" htmlFor="filtro-owner">
            Mostrar
          </label>
          <select
            id="filtro-owner"
            className="select select-inline"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
          >
            {FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="empty">
          {owner
            ? "No hay conversaciones con este filtro."
            : "Aún no hay conversaciones. Cuando llegue un mensaje por WhatsApp aparecerá aquí."}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">Teléfono</th>
                <th scope="col">Estado</th>
                <th scope="col">Último mensaje</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link href={`/conversations/${item.id}`}>
                      {item.contactName ?? "Sin nombre"}
                    </Link>
                  </td>
                  <td className="muted">{item.phone}</td>
                  <td>
                    <span className="status">
                      <span
                        className={OWNER_DOT_CLASS[item.owner] ?? "dot"}
                        aria-hidden="true"
                      />
                      {OWNER_LABELS[item.owner] ?? item.owner}
                    </span>
                  </td>
                  <td>
                    <div className="cell-stack">
                      <span className="preview">{item.lastMessage?.body ?? "—"}</span>
                      <span className="meta">{formatDateTime(item.lastMessageAt)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
