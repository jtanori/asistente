import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const emptyVariants = cva("", {
  variants: {
    variant: {
      default:
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center",
      compact: "flex w-full flex-row items-center gap-4 rounded-xl border p-4 text-left",
    },
  },
  defaultVariants: { variant: "default" },
});

function Empty({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof emptyVariants>) {
  return (
    <div
      data-slot="empty"
      data-variant={variant ?? "default"}
      className={cn("group", emptyVariants({ variant }), className)}
      {...props}
    />
  );
}

const emptyMediaVariants = cva(
  "flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent [&_svg]:size-10 [&_svg]:text-muted-foreground",
        icon: "size-10 rounded-full bg-muted text-muted-foreground [&_svg]:size-5",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

function EmptyMedia({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof emptyMediaVariants>) {
  return (
    <div data-slot="empty-media" className={cn(emptyMediaVariants({ variant }), className)} {...props} />
  );
}

function EmptyTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="empty-title" className={cn("text-base font-medium", className)} {...props} />;
}

function EmptyDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-description"
      className={cn("max-w-md text-balance text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function EmptyContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-content"
      className={cn(
        "mt-2 flex flex-wrap items-center justify-center gap-2 group-data-[variant=compact]:mt-0",
        className
      )}
      {...props}
    />
  );
}

export { Empty, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent, emptyMediaVariants, emptyVariants };
