import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative grid w-full grid-cols-[auto_1fr] items-start gap-3 rounded-lg border p-4 text-sm",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-card-foreground",
        info: "border-info-border bg-info-soft text-foreground",
        success: "border-success-border bg-success-soft text-foreground",
        warning: "border-warning-border bg-warning-soft text-foreground",
        destructive: "border-destructive-border bg-destructive-soft text-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

const ALERT_ICONS = {
  default: Info,
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  destructive: XCircle,
} as const;

function Alert({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  // A destructive/warning alert interrupts; info/success do not.
  const isUrgent = variant === "destructive" || variant === "warning";
  const Icon = ALERT_ICONS[variant ?? "default"];

  return (
    <div
      data-slot="alert"
      data-variant={variant}
      role={isUrgent ? "alert" : "status"}
      aria-live={isUrgent ? "assertive" : "polite"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          variant === "destructive" && "text-destructive-soft-foreground",
          variant === "warning" && "text-warning-soft-foreground",
          variant === "success" && "text-success-soft-foreground",
          variant === "info" && "text-info-soft-foreground"
        )}
      />
      <div data-slot="alert-content" className="grid gap-1">
        {children}
      </div>
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  // No es un encabezado: dentro de un alert basta el peso tipográfico, y un
  // `h5` suelto rompería la jerarquía de encabezados de la página.
  return (
    <div data-slot="alert-title" className={cn("font-medium leading-none", className)} {...props} />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-sm text-muted-foreground [&_p]:leading-relaxed", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, alertVariants };
