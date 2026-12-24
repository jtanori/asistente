"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useShellHealth } from "@/components/app-shell-provider";
import type { ShellHealthStatus } from "@/lib/types";

const COPY: Record<
  ShellHealthStatus,
  { label: string; short: string; tone: "ok" | "attention" | "danger" | "unknown" }
> = {
  operational: { label: "Asistente activo", short: "Activo", tone: "ok" },
  attention: { label: "Requiere atención", short: "Atención", tone: "attention" },
  disconnected: { label: "Sin conexión", short: "Sin conexión", tone: "danger" },
  unknown: { label: "No se pudo verificar", short: "Sin verificar", tone: "unknown" },
};

export function HealthIndicator() {
  const { health, loading, status } = useShellHealth();
  const verifying = loading && !health;
  const copy = verifying
    ? { label: "Verificando…", short: "Verificando", tone: "unknown" as const }
    : COPY[status];
  const ariaLabel = verifying
    ? "Verificando salud del asistente"
    : `${copy.label}. Ver detalle de salud del asistente`;

  return (
    <Link
      href="/asistente?tab=resumen#salud"
      className={`health-indicator health-${copy.tone}`}
      aria-label={ariaLabel}
    >
      <span className={`health-dot health-dot-${copy.tone}`} aria-hidden="true" />
      <span className="health-label health-label-long">{copy.label}</span>
      <span className="health-label health-label-short">{copy.short}</span>
    </Link>
  );
}
