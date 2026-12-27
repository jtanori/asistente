import * as React from "react";
import * as SeparatorPrimitive from "@radix-ui/react-separator";
import { cn } from "@/lib/utils";

function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: React.ComponentProps<typeof SeparatorPrimitive.Root> & {
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
}) {
  return (
    <SeparatorPrimitive.Root
      data-slot="separator"
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className
      )}
      {...(decorative ? { role: "none", "aria-orientation": undefined } : { role: "separator", "aria-orientation": orientation })}
      {...props}
    />
  );
}
export { Separator };
