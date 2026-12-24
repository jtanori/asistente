"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useCallback, useEffect, useState } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Summary } from "@/lib/types";
import { HealthSummaryCard } from "./health-summary-card";
import { OnboardingBanner } from "./onboarding-banner";

export function SummaryTab() {
  const tenantTimezone = useTenantTimezone();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback((announce = false) => {
    api<Summary>("dashboard/summary")
      .then((data) => {
        setSummary(data);
        setError(null);
        if (announce) setNotice("Resumen actualizado.");
      })
      .catch((cause: unknown) => {
        setNotice(null);
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? "No se pudo cargar el resumen."
            : messageFromBody(cause, "No se pudo cargar el resumen."),
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function refresh() {
    setLoading(true);
    setError(null);
    setNotice(null);
    load(true);
  }

  if (error && !summary) {
    return (
      <div className="stack">
        <ErrorState message={error} onRetry={refresh} />
      </div>
    );
  }

  if (!summary) {
    return (
      <LoadingState
        label={loading ? "Cargando resumen…" : "Sin datos todavía."}
        variant="block"
      />
    );
  }

  return (
    <div className="stack">
      <div className="row-between">
        <p className="muted flush">
          Así está trabajando tu asistente con los datos disponibles ahora.
        </p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={refresh}
          disabled={loading}
        >
          {loading ? "Actualizando…" : "Actualizar"}
        </button>
      </div>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      <div className="summary-grid">
        <Link href="/" className="summary-card">
          <span className="summary-label">Conversaciones abiertas</span>
          <span className="summary-value">{summary.openConversations}</span>
          <span className="meta">Ver Bandeja</span>
        </Link>

        <Link href="/?owner=automated" className="summary-card">
          <span className="summary-label">Con el asistente</span>
          <span className="summary-value">{summary.automatedConversations}</span>
          <span className="meta">Ver conversaciones del asistente</span>
        </Link>

        <div className="summary-card summary-card-static">
          <span className="summary-label">Handoffs activos</span>
          <span className="summary-value">{summary.activeHandoffs}</span>
          <span className="summary-actions">
            <Link href="/?owner=handoff_requested">Requieren atención</Link>
            <Link href="/?owner=human_owned">Conmigo</Link>
          </span>
        </div>

        <Link href="/?tab=clientes" className="summary-card">
          <span className="summary-label">Clientes nuevos</span>
          <span className="summary-value">{summary.newLeads}</span>
          <span className="meta">Ver clientes</span>
        </Link>

        <div className="summary-card summary-card-static">
          <span className="summary-label">Fallos registrados (histórico)</span>
          <span className="summary-value">{summary.failedMessages}</span>
          <span className="meta">Incluye fallos históricos de envío</span>
        </div>
      </div>

      <p className="meta flush">
        <span>Último evento:</span>{" "}
        {summary.lastEventAt ? formatDateTime(summary.lastEventAt, tenantTimezone) : "Sin eventos aún"}
      </p>

      <OnboardingBanner />

      <HealthSummaryCard />
    </div>
  );
}
