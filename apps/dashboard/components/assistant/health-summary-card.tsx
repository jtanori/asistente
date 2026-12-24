"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth } from "@/components/app-shell-provider";
import { formatDateTime } from "@/lib/format";
import type { DashboardHealth, HealthReason, HealthStatus } from "@/lib/types";

const STATUS_LABEL: Record<HealthStatus, string> = {
  operational: "Operativo",
  attention: "Requiere atención",
  disconnected: "Sin conexión",
};

const STATUS_TONE: Record<HealthStatus, string> = {
  operational: "ok",
  attention: "attention",
  disconnected: "danger",
};

const REASON_LABEL: Record<HealthReason, string> = {
  database_unavailable: "La base de datos no está respondiendo.",
  channel_missing: "WhatsApp no está conectado; falta configurar un canal.",
  channel_inactive: "WhatsApp no está conectado; el canal está inactivo.",
  recent_failure: "Hubo un fallo de envío en las últimas 24 h.",
  llm_offline: "El asistente está en modo offline; respuestas limitadas.",
  pending_handoffs: "Hay conversaciones esperando atención humana.",
};

function whatsappLabel(health: DashboardHealth): string {
  if (health.whatsapp.active) return "Configurado y activo";
  if (health.whatsapp.configured) return "Inactivo";
  return "Sin canal";
}

function reasonText(reason: HealthReason, health: DashboardHealth): string {
  if (reason === "recent_failure" && health.lastAlert?.action) {
    return `${REASON_LABEL.recent_failure} ${health.lastAlert.action}`;
  }
  return REASON_LABEL[reason];
}

function alertDetail(health: DashboardHealth): string {
  const parts: string[] = [];
  if (health.lastFailureAt) parts.push(`Último fallo: ${formatDateTime(health.lastFailureAt)}`);
  if (health.lastAlert) {
    parts.push(`Alerta: ${health.lastAlert.reason}`);
    if (health.lastAlert.errorCode) parts.push(health.lastAlert.errorCode);
  }
  return parts.length > 0 ? parts.join(" · ") : "Sin fallos registrados";
}

export function HealthSummaryCard() {
  const { health, loading, refresh } = useShellHealth();

  return (
    <section id="salud" className="health-card" aria-labelledby="health-card-title">
      <div className="row-between">
        <div>
          <h2 id="health-card-title" className="section-title flush">
            Salud de conexión
          </h2>
          {health ? (
            <p className="health-status-line">
              <span className={`badge health-badge-${STATUS_TONE[health.status]}`}>
                {STATUS_LABEL[health.status]}
              </span>
              <span className="meta">Actualizado: {formatDateTime(health.checkedAt)}</span>
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={refresh}
          disabled={loading}
        >
          {loading ? "Actualizando…" : "Actualizar"}
        </button>
      </div>

      {!health ? (
        loading ? (
          <p className="loading" role="status">
            Verificando salud del asistente…
          </p>
        ) : (
          <div className="error-box" role="alert">
            <p className="flush">
              No se pudo verificar la salud del asistente. Intenta de nuevo.
            </p>
            <button type="button" className="btn btn-secondary mt-8" onClick={refresh}>
              Reintentar
            </button>
          </div>
        )
      ) : (
        <>
          {health.reasons.length > 0 ? (
            <ul className="health-reasons">
              {health.reasons.map((reason) => (
                <li key={reason}>{reasonText(reason, health)}</li>
              ))}
            </ul>
          ) : (
            <p className="meta flush">Sin alertas pendientes.</p>
          )}

          <dl className="health-facts">
            <div>
              <dt>WhatsApp</dt>
              <dd>{whatsappLabel(health)}</dd>
            </div>
            <div>
              <dt>LLM</dt>
              <dd>
                {health.llm.mode === "live" ? "En línea" : "Modo offline (respuestas limitadas)"}
              </dd>
            </div>
            <div>
              <dt>Handoffs pendientes</dt>
              <dd>
                <Link href="/?owner=handoff_requested">
                  {health.pending.handoffs} esperando atención
                </Link>
              </dd>
            </div>
            <div>
              <dt>Conversaciones con persona</dt>
              <dd>
                <Link href="/?owner=human_owned">
                  {health.pending.humanOwned} atendidas por una persona
                </Link>
              </dd>
            </div>
            <div>
              <dt>Último envío exitoso</dt>
              <dd>
                {health.lastSuccessAt
                  ? formatDateTime(health.lastSuccessAt)
                  : "Sin mensajes recientes"}
              </dd>
            </div>
            <div>
              <dt>Último fallo registrado</dt>
              <dd>
                {alertDetail(health)}
                {!health.reasons.includes("recent_failure") && health.lastAlert
                  ? " (histórico, solo informativo)"
                  : ""}
              </dd>
            </div>
          </dl>

          {health.lastAlert ? (
            <div className="health-alert-detail">
              <p className="meta flush">
                Última alerta registrada
                {!health.reasons.includes("recent_failure")
                  ? " (histórico, solo informativo)"
                  : ""}
                :
              </p>
              <p className="flush">
                {health.lastAlert.reason}
                {health.lastAlert.errorCode ? ` · ${health.lastAlert.errorCode}` : ""} ·{" "}
                {formatDateTime(health.lastAlert.occurredAt)}
              </p>
              {health.lastAlert.action ? (
                <p className="meta flush">Acción sugerida: {health.lastAlert.action}</p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
