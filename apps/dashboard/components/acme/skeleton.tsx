import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Skeleton — placeholder geométrico para estados pending (R24).
 *
 * Reglas de uso:
 * - Replica la geometría del contenido real para evitar layout shift (R24).
 * - `aria-hidden="true"` por contrato (R25): la carga se anuncia en el
 *   contenedor padre mediante `aria-busy="true"`, no aquí.
 * - El color viene de `bg-muted`, un token semántico (R1).
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
