interface LoadingStateProps {
  label?: string;
  variant?: "inline" | "block";
  className?: string;
}

export function LoadingState({
  label = "Cargando…",
  variant = "inline",
  className,
}: LoadingStateProps) {
  return (
    <p
      className={`loading loading-${variant}${className ? ` ${className}` : ""}`}
      role="status"
      aria-busy="true"
    >
      {label}
    </p>
  );
}
