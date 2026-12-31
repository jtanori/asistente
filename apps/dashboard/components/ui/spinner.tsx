import * as React from "react";
import { cn } from "@/lib/utils";

export type SpinnerMessages = {
  loading: string;
};

export const defaultSpinnerMessages: SpinnerMessages = {
  loading: "Cargando",
};

function Spinner({
  className,
  messages,
  "aria-label": ariaLabel,
  ...props
}: React.ComponentProps<"svg"> & { messages?: Partial<SpinnerMessages> }) {
  const t = { ...defaultSpinnerMessages, ...messages };
  return (
    <svg
      role="status"
      aria-label={ariaLabel ?? t.loading}
      data-slot="spinner"
      viewBox="0 0 24 24"
      fill="none"
      className={cn("size-4 animate-spin", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export { Spinner };
