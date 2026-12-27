import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

interface FormFieldProps extends Omit<React.ComponentProps<"div">, "children"> {
  label: string;
  /** Error de validación: se anuncia y marca el control con `aria-invalid`. */
  error?: string;
  /** Descripción persistente del campo; puede coexistir con `error` (se renderiza debajo). */
  hint?: string;
  required?: boolean;
  children: React.ReactElement;
}

function FormField({ label, error, hint, required, children, className, ...props }: FormFieldProps) {
  const id = React.useId();
  const errorId = `${id}-error`;
  const descriptionId = `${id}-description`;
  const describedBy = [error ? errorId : undefined, hint ? descriptionId : undefined]
    .filter(Boolean)
    .join(" ");

  return (
    <div data-slot="form-field" className={cn("grid gap-1.5", className)} {...props}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive"> *</span>
        )}
      </Label>

      {React.cloneElement(children, {
        id,
        "aria-invalid": !!error || undefined,
        "aria-describedby": describedBy || undefined,
      } as Partial<unknown>)}

      {error && (
        <p
          id={errorId}
          data-slot="form-message"
          data-state="error"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      )}
      {hint && (
        <p
          id={descriptionId}
          data-slot="form-message"
          data-state="hint"
          className="text-xs text-muted-foreground"
        >
          {hint}
        </p>
      )}
    </div>
  );
}

export { FormField, Label };
