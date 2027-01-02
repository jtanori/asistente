"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

interface InputGroupContextValue {
  id?: string;
  ariaInvalid?: React.AriaAttributes["aria-invalid"];
  describedBy?: string;
}

const InputGroupContext = React.createContext<InputGroupContextValue | null>(null);

const InputGroup = React.forwardRef<HTMLDivElement, React.ComponentProps<"div">>(
  (
    {
      className,
      id,
      "aria-invalid": ariaInvalid,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref
  ) => {
    const invalid = ariaInvalid === true || ariaInvalid === "true";

    return (
      <InputGroupContext.Provider value={{ id, ariaInvalid, describedBy: ariaDescribedBy }}>
        <div
          ref={ref}
          data-slot="input-group"
          data-invalid={invalid || undefined}
          className={cn(
            "flex h-9 w-full min-w-0 items-center rounded-md border border-input bg-transparent shadow-sm transition-colors",
            "focus-within:border-ring focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
            "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:bg-muted has-[input:disabled]:text-muted-foreground",
            "has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40",
            "data-[invalid=true]:border-destructive data-[invalid=true]:ring-destructive/20 dark:data-[invalid=true]:ring-destructive/40",
            className
          )}
          {...props}
        />
      </InputGroupContext.Provider>
    );
  }
);
InputGroup.displayName = "InputGroup";

const inputGroupAddonVariants = cva(
  "flex shrink-0 items-center gap-2 text-muted-foreground [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      align: {
        start: "order-first pl-3 pr-1",
        end: "order-last pl-1 pr-2",
      },
    },
    defaultVariants: { align: "start" },
  }
);

const InputGroupAddon = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>
>(({ className, align = "start", ...props }, ref) => (
  <div
    ref={ref}
    data-slot="input-group-addon"
    data-align={align}
    className={cn(inputGroupAddonVariants({ align }), className)}
    {...props}
  />
));
InputGroupAddon.displayName = "InputGroupAddon";

const InputGroupInput = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  (
    {
      className,
      type,
      id,
      "aria-invalid": ariaInvalid,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref
  ) => {
    const group = React.useContext(InputGroupContext);
    const invalid = ariaInvalid ?? group?.ariaInvalid;
    const describedBy = ariaDescribedBy ?? group?.describedBy;

    return (
      <input
        ref={ref}
        type={type}
        id={id ?? group?.id}
        data-slot="input-group-input"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn(
          "flex h-full min-w-0 flex-1 bg-transparent px-3 py-1 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:text-muted-foreground",
          className
        )}
        {...props}
      />
    );
  }
);
InputGroupInput.displayName = "InputGroupInput";

const inputGroupButtonVariants = cva(
  "relative inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors after:absolute after:-inset-1 after:content-[''] hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
);

const InputGroupButton = React.forwardRef<HTMLButtonElement, React.ComponentProps<"button">>(
  ({ className, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      data-slot="input-group-button"
      className={cn(inputGroupButtonVariants(), className)}
      {...props}
    />
  )
);
InputGroupButton.displayName = "InputGroupButton";

export {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
  inputGroupAddonVariants,
  inputGroupButtonVariants,
};
