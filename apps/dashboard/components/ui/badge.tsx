import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-border text-foreground",
        destructive: "border-transparent bg-destructive text-destructive-foreground",
        success: "border-transparent bg-success text-success-foreground",
        warning: "border-transparent bg-warning text-warning-foreground",
        info: "border-transparent bg-info text-info-foreground",
        defaultSoft: "rounded-full border-transparent bg-primary/10 text-primary-soft-foreground",
        secondarySoft: "rounded-full border-transparent bg-secondary text-secondary-foreground",
        destructiveSoft: "rounded-full border-transparent bg-destructive/10 text-destructive-soft-foreground",
        successSoft: "rounded-full border-transparent bg-success/10 text-success-soft-foreground",
        warningSoft: "rounded-full border-transparent bg-warning/10 text-warning-soft-foreground",
        infoSoft: "rounded-full border-transparent bg-info/10 text-info-soft-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
