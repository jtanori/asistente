import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export type FormFieldMessages = {
  /**
   * Aviso que se anuncia cuando el control no admite `aria-required`
   * (p. ej. `Slider`: `role="slider"` no la admite en WAI-ARIA 1.2).
   */
  required: string;
};

export const defaultFormFieldMessages: FormFieldMessages = {
  required: "Campo obligatorio",
};

/**
 * Marca de capacidad ARIA de un control componible.
 *
 * `__supportsAriaRequired: false` declara que el rol ARIA del control **no**
 * admite `aria-required`: es el caso de `role="slider"`, que en WAI-ARIA 1.2
 * solo admite `aria-errormessage`, `aria-haspopup`, `aria-invalid`,
 * `aria-orientation` y `aria-readonly` (sus roles heredados `input` y `range`
 * son abstractos). Colgarle `aria-required` produce un atributo inerte que
 * ningún lector de pantalla anuncia, así que quien lo componga debe
 * comunicarlo por otra vía.
 */
type AriaRequiredSupport = {
  /** `false` si el rol ARIA del control no admite `aria-required`. */
  __supportsAriaRequired?: boolean;
};

interface FormFieldProps extends Omit<React.ComponentProps<"div">, "children"> {
  label: string;
  /** Error de validación: se anuncia y marca el control con `aria-invalid`. */
  error?: string;
  /** Descripción persistente del campo; puede coexistir con `error` (se renderiza debajo). */
  hint?: string;
  required?: boolean;
  /** Sobrescribe los textos anunciados por el campo. */
  messages?: Partial<FormFieldMessages>;
  children: React.ReactElement;
}

function FormField({
  label,
  error,
  hint,
  required,
  messages,
  children,
  className,
  ...props
}: FormFieldProps) {
  const id = React.useId();
  const errorId = `${id}-error`;
  const descriptionId = `${id}-description`;
  const requiredId = `${id}-required`;
  const t = { ...defaultFormFieldMessages, ...messages };

  // El asterisco es decorativo (`aria-hidden`), así que la obligatoriedad tiene
  // que anunciarse en el control: `required` para controles nativos y
  // `aria-required` para cualquier control (Radix, Switch, Select…).
  const isNativeControl =
    typeof children.type === "string" &&
    ["input", "textarea", "select"].includes(children.type as string);

  // `aria-required` solo es válida en los roles que la admiten. `Slider`
  // (`role="slider"`) no la admite: el atributo sería inerte y engañoso, así
  // que no se inyecta y la obligatoriedad se anuncia con un texto que el
  // control describe (`aria-describedby`).
  const childType = children.type as AriaRequiredSupport | string;
  const canUseAriaRequired =
    typeof childType === "string" || childType.__supportsAriaRequired !== false;
  const announcesRequiredness = !!required && !canUseAriaRequired;

  const describedBy = [
    error ? errorId : undefined,
    hint ? descriptionId : undefined,
    announcesRequiredness ? requiredId : undefined,
  ]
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
        ...(required && canUseAriaRequired
          ? {
              "aria-required": true,
              ...(isNativeControl ? { required: true } : {}),
            }
          : {}),
      } as Partial<unknown>)}

      {announcesRequiredness && (
        <p
          id={requiredId}
          data-slot="form-message"
          data-state="required"
          className="sr-only"
        >
          {t.required}
        </p>
      )}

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
