import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentProps<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    data-slot="label"
    className={cn(
      "flex select-none items-center gap-2 text-sm font-medium leading-none",
      "peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
      // Grupo deshabilitado: se matchean los dos valores con los que se marca
      // un control deshabilitado — el atributo vacío que emite Radix
      // (`data-disabled=""`) y el "true" explícito. Un `data-disabled="false"`
      // (React serializa los `data-*` booleanos como texto) no debe atenuar
      // una etiqueta habilitada.
      "group-data-[disabled=\"\"]:opacity-50 group-data-[disabled=\"true\"]:opacity-50",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export { Label };
