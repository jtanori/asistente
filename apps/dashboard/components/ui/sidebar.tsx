"use client";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { ChevronRight, PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const SIDEBAR_KEYBOARD_SHORTCUT = "b";

export type SidebarMessages = {
  toggleLabel: string;
  toggleTitle: string;
};

export const defaultSidebarMessages: SidebarMessages = {
  toggleLabel: "Alternar sidebar",
  toggleTitle: "Alternar sidebar (⌘B / Ctrl+B)",
};

function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false);
  React.useEffect(() => {
    const mql = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return isMobile;
}

// El bloqueo del `body` se cuenta: dos providers en la misma página (un block
// dentro de otro, dos previews) no deben pisarse. Cada uno libera lo suyo y el
// scroll vuelve solo cuando se cierra el último.
let bodyScrollLocks = 0;
let bodyOverflowBeforeLock = "";

function lockBodyScroll() {
  if (bodyScrollLocks === 0) {
    bodyOverflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  bodyScrollLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    bodyScrollLocks -= 1;
    if (bodyScrollLocks === 0) document.body.style.overflow = bodyOverflowBeforeLock;
  };
}

type SidebarContextValue = {
  /** Estado del sidebar de escritorio. */
  state: "expanded" | "collapsed";
  /** `open` = expandido en escritorio. En móvil el drawer tiene su propio estado. */
  open: boolean;
  setOpen: (v: boolean | ((v: boolean) => boolean)) => void;
  /** Drawer móvil. Independiente de `open`: en móvil no hay panel permanente. */
  mobileOpen: boolean;
  setMobileOpen: (v: boolean | ((v: boolean) => boolean)) => void;
  /** Alterna el modo activo: drawer en móvil, colapso en escritorio. */
  toggle: () => void;
  isMobile: boolean;
  /** Id of the panel element, so `SidebarTrigger` can point `aria-controls` at it. */
  sidebarId: string;
};
const SidebarContext = React.createContext<SidebarContextValue | null>(null);
const SidebarFlyoutContext = React.createContext<{
  openFlyoutId: string | null;
  setOpenFlyoutId: React.Dispatch<React.SetStateAction<string | null>>;
} | null>(null);

function useSidebar() {
  const ctx = React.useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar debe usarse dentro de <SidebarProvider>");
  return ctx;
}

type SidebarProviderProps = {
  defaultOpen?: boolean;
  /** Controlled desktop state. Without `onOpenChange` the provider is read-only. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controlled mobile drawer state. Without `onMobileOpenChange` it is read-only. */
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
};

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange,
  mobileOpen: mobileOpenProp,
  onMobileOpenChange,
  children,
}: SidebarProviderProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  // El drawer arranca cerrado aunque `defaultOpen` sea `true`: en móvil no hay
  // sitio para un panel permanente, y abrirlo taparía el contenido (y en un
  // preview embebido, el overlay se comería todos los clics).
  const [uncontrolledMobileOpen, setUncontrolledMobileOpen] = React.useState(false);
  const [openFlyoutId, setOpenFlyoutId] = React.useState<string | null>(null);
  const open = openProp ?? uncontrolledOpen;
  const mobileOpen = mobileOpenProp ?? uncontrolledMobileOpen;
  const isMobile = useIsMobile();
  const sidebarId = `sidebar-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const setOpen = React.useCallback(
    (v: boolean | ((v: boolean) => boolean)) => {
      if (openProp !== undefined) {
        onOpenChange?.(typeof v === "function" ? v(openProp) : v);
        return;
      }
      // The updater stays pure: it only maps previous state to next state.
      setUncontrolledOpen((prev) => (typeof v === "function" ? v(prev) : v));
    },
    [openProp, onOpenChange]
  );
  const setMobileOpen = React.useCallback(
    (v: boolean | ((v: boolean) => boolean)) => {
      if (mobileOpenProp !== undefined) {
        onMobileOpenChange?.(typeof v === "function" ? v(mobileOpenProp) : v);
        return;
      }
      setUncontrolledMobileOpen((prev) => (typeof v === "function" ? v(prev) : v));
    },
    [mobileOpenProp, onMobileOpenChange]
  );

  // Un solo `toggle`, dos estados: el atajo ⌘B y el trigger no tienen que saber
  // en qué modo están.
  const toggle = React.useCallback(() => {
    if (isMobile) setMobileOpen((v) => !v);
    else setOpen((v) => !v);
  }, [isMobile, setMobileOpen, setOpen]);

  // Al pasar a escritorio el drawer se cierra: el panel de desktop es estático y
  // si quedara abierto reaparecería al encoger la ventana de nuevo.
  React.useEffect(() => {
    if (!isMobile && mobileOpen) setMobileOpen(false);
  }, [isMobile, mobileOpen, setMobileOpen]);

  // Drawer abierto = modal: `Esc` cierra y el fondo no scrollea (R27).
  React.useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    const releaseScrollLock = lockBodyScroll();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      releaseScrollLock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isMobile, mobileOpen, setMobileOpen]);

  // Persistence is a best-effort side effect, never part of the toggle: a
  // throwing `document.cookie` write (sandboxed iframe, blocked storage) must
  // not be able to swallow the click. The primitive **writes** `sidebar_state`
  // in uncontrolled mode and deliberately never reads it — reading on the client
  // would flash and mismatch the server render. Consumers read it on the server
  // (`cookies().get("sidebar_state")`) and pass the result as `defaultOpen`.
  // In controlled mode the consumer owns persistence.
  React.useEffect(() => {
    if (openProp !== undefined) return;
    try {
      document.cookie = `sidebar_state=${open}; path=/; max-age=604800; SameSite=Lax`;
    } catch {
      // Storage unavailable: the sidebar keeps working, it just forgets.
    }
  }, [open, openProp]);

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === SIDEBAR_KEYBOARD_SHORTCUT && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggle]);

  const state = open ? "expanded" : "collapsed";
  return (
    <SidebarContext.Provider
      value={{ state, open, setOpen, mobileOpen, setMobileOpen, toggle, isMobile, sidebarId }}
    >
      <SidebarFlyoutContext.Provider value={{ openFlyoutId, setOpenFlyoutId }}>
        <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
      </SidebarFlyoutContext.Provider>
    </SidebarContext.Provider>
  );
}

function Sidebar({ className, children, ...props }: React.ComponentProps<"div">) {
  const { state, isMobile, mobileOpen, setMobileOpen, sidebarId } = useSidebar();

  if (isMobile) {
    return (
      // `inert` en vez de `aria-hidden`: el drawer contiene botones enfocables y
      // `aria-hidden` sobre contenido enfocable es en sí una violación de a11y.
      // Cerrado no recibe clics ni foco, y no se anuncia.
      <div
        data-slot="sidebar-offcanvas"
        data-state={mobileOpen ? "open" : "closed"}
        inert={!mobileOpen}
        className={cn("fixed inset-0 z-(--z-modal) md:hidden", !mobileOpen && "pointer-events-none")}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className={cn(
            "absolute inset-0 bg-background/80 backdrop-blur-sm transition-opacity",
            mobileOpen ? "opacity-100" : "opacity-0"
          )}
        />
        <div
          id={sidebarId}
          data-slot="sidebar"
          data-state={state}
          className={cn(
            "absolute inset-y-0 left-0 flex w-(--sidebar-width) flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200",
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div data-slot="sidebar-wrapper" data-state={state} className="group peer hidden md:block">
      <div className={cn("relative h-svh bg-transparent transition-[width] duration-200 ease-linear", "w-(--sidebar-width) group-data-[state=collapsed]:w-(--sidebar-width-icon)")} />
      <div
        id={sidebarId}
        data-slot="sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-(--z-sticky) hidden h-svh flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-linear md:flex",
          "w-(--sidebar-width) group-data-[state=collapsed]:w-(--sidebar-width-icon)",
          className
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn("flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-border px-4 group-data-[state=collapsed]:justify-center group-data-[state=collapsed]:px-0", className)}
      {...props}
    />
  );
}
function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-auto py-4 group-data-[state=collapsed]:items-center", className)}
      {...props}
    />
  );
}
function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="sidebar-footer" className={cn("mt-auto shrink-0 border-t border-sidebar-border p-2", className)} {...props} />
  );
}
function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sidebar-group" className={cn("grid gap-1 px-2", className)} {...props} />;
}
function SidebarGroupLabel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="sidebar-group-label" className={cn("px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase group-data-[state=collapsed]:hidden", className)} {...props} />
  );
}
function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul data-slot="sidebar-menu" className={cn("grid gap-1", className)} {...props} />;
}
function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" className={className} {...props} />;
}

const sidebarMenuButtonVariants = cva(
  "relative flex w-full items-center justify-start gap-2 overflow-hidden rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary before:opacity-0 before:content-[''] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[active=true]:before:opacity-100 [&_svg]:size-4 [&_svg]:shrink-0 group-data-[state=collapsed]:justify-center group-data-[state=collapsed]:px-0"
);

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean; isActive?: boolean; tooltip?: string }) {
  const Comp = asChild ? Slot : "button";
  const { state, isMobile } = useSidebar();
  const button = (
    <Comp data-slot="sidebar-menu-button" data-active={isActive || undefined} className={cn(sidebarMenuButtonVariants(), className)} {...props} />
  );
  if (tooltip && state === "collapsed" && !isMobile) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right">{tooltip}</TooltipContent>
      </Tooltip>
    );
  }
  return button;
}

function SidebarMenuSub({
  className,
  ref,
  ...props
}: React.ComponentProps<"ul"> & { ref?: React.Ref<HTMLUListElement> }) {
  return (
    <ul
      ref={ref}
      data-slot="sidebar-menu-sub"
      className={cn(
        "mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-l border-sidebar-border px-2.5 py-0.5",
        "group-data-[state=collapsed]:hidden",
        className
      )}
      {...props}
    />
  );
}

function SidebarMenuSubItem({
  className,
  ref,
  ...props
}: React.ComponentProps<"li"> & { ref?: React.Ref<HTMLLIElement> }) {
  return (
    <li
      ref={ref}
      data-slot="sidebar-menu-sub-item"
      className={cn("group/menu-sub-item relative", className)}
      {...props}
    />
  );
}

function SidebarMenuSubButton({
  asChild = false,
  size = "md",
  isActive = false,
  className,
  ref,
  onClick,
  onKeyDown,
  "aria-disabled": ariaDisabled,
  ...props
}: React.ComponentProps<"a"> & {
  ref?: React.Ref<HTMLAnchorElement>;
  asChild?: boolean;
  size?: "sm" | "md";
  isActive?: boolean;
}) {
  const Comp = asChild ? Slot : "a";
  const isAriaDisabled = ariaDisabled === true || ariaDisabled === "true";
  return (
    <Comp
      ref={ref}
      data-slot="sidebar-menu-sub-button"
      data-size={size}
      data-active={isActive || undefined}
      aria-disabled={ariaDisabled}
      onClick={(event) => {
        if (isAriaDisabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      onKeyDown={(event) => {
        if (isAriaDisabled && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          return;
        }
        onKeyDown?.(event);
      }}
      className={cn(
        "relative flex h-7 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-md px-2 text-left text-sidebar-foreground outline-none transition-colors before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary before:opacity-0 before:content-['']",
        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
        "data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[active=true]:before:opacity-100",
        "[&>span:last-child]:truncate [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-sidebar-accent-foreground",
        size === "sm" && "h-6 text-xs",
        size === "md" && "text-sm",
        "group-data-[state=collapsed]:hidden",
        className
      )}
      {...props}
    />
  );
}

function getSubmenuFocusableItems(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      '[data-slot="sidebar-menu-sub-button"], a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.getAttribute("aria-disabled") !== "true" &&
      element.tabIndex !== -1 &&
      !element.closest('[hidden], [inert], [aria-hidden="true"]')
  );
}

type SidebarMenuCollapsibleProps = Omit<
  React.ComponentProps<"button">,
  | "children"
  | "className"
  | "onClick"
  | "type"
  | "aria-label"
  | "aria-expanded"
  | "aria-controls"
  | "aria-haspopup"
  | "data-slot"
> & {
  label: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  isActive?: boolean;
  tooltip?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  flyoutClassName?: string;
  flyoutContainer?: HTMLElement | null;
  "aria-label"?: string;
};

function SidebarMenuCollapsible({
  label,
  icon,
  children,
  isActive = false,
  tooltip,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  className,
  flyoutClassName,
  flyoutContainer,
  "aria-label": ariaLabel,
  ref,
  ...buttonProps
}: SidebarMenuCollapsibleProps & { ref?: React.Ref<HTMLButtonElement> }) {
  const { state, isMobile } = useSidebar();
  const collapsedRail = !isMobile && state === "collapsed";
  const flyoutContext = React.useContext(SidebarFlyoutContext);
  const baseId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const submenuId = `sidebar-submenu-${baseId}`;
  const flyoutId = `sidebar-flyout-${baseId}`;
  const flyoutLabelId = `sidebar-flyout-label-${baseId}`;
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const inlineOpen = openProp ?? uncontrolledOpen;
  const [uncontrolledFlyoutOpen, setUncontrolledFlyoutOpen] = React.useState(false);
  const flyoutRef = React.useRef<HTMLDivElement>(null);
  const flyoutOpen = flyoutContext
    ? flyoutContext.openFlyoutId === flyoutId
    : uncontrolledFlyoutOpen;

  const setFlyoutOpen = React.useCallback(
    (next: boolean) => {
      if (flyoutContext) {
        flyoutContext.setOpenFlyoutId((current) =>
          next ? flyoutId : current === flyoutId ? null : current
        );
      } else {
        setUncontrolledFlyoutOpen(next);
      }
    },
    [flyoutContext, flyoutId]
  );

  React.useEffect(() => {
    if (!collapsedRail && flyoutOpen) setFlyoutOpen(false);
  }, [collapsedRail, flyoutOpen, setFlyoutOpen]);

  const handleInlineOpenChange = (next: boolean) => {
    if (openProp === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const accessibleLabel =
    ariaLabel ?? tooltip ?? (typeof label === "string" ? label : undefined);
  const tooltipContent =
    tooltip ?? (typeof label === "string" ? label : accessibleLabel);

  const handleFlyoutOpenAutoFocus = (event: Event) => {
    event.preventDefault();
    const root = flyoutRef.current;
    if (!root) return;
    const first = getSubmenuFocusableItems(root)[0] ?? root;
    first.focus();
  };

  const handleFlyoutKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const root = flyoutRef.current ?? event.currentTarget;
    const items = getSubmenuFocusableItems(root);
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(currentIndex + 1 + items.length) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const handleFlyoutClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('[data-slot="sidebar-menu-sub-button"], a[href], button:not([disabled])')) {
      setFlyoutOpen(false);
    }
  };

  const triggerContent = (
    <>
      {icon}
      <span className="min-w-0 flex-1 truncate group-data-[state=collapsed]:sr-only">{label}</span>
      <ChevronRight
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=collapsed]:hidden",
          inlineOpen && "rotate-90"
        )}
      />
    </>
  );

  if (!collapsedRail) {
    return (
      <SidebarMenuItem
        data-slot="sidebar-menu-item"
        data-state={inlineOpen ? "open" : "closed"}
      >
        <Collapsible open={inlineOpen} onOpenChange={handleInlineOpenChange}>
          <CollapsibleTrigger
            asChild
            className="flex w-full focus-visible:ring-sidebar-ring focus-visible:ring-offset-background"
          >
            <button
              ref={ref}
              type="button"
              data-slot="sidebar-menu-button"
              data-active={isActive || undefined}
              data-state={inlineOpen ? "open" : "closed"}
              aria-label={accessibleLabel}
              aria-expanded={inlineOpen}
              aria-controls={submenuId}
              className={cn(sidebarMenuButtonVariants(), className)}
              {...buttonProps}
            >
              {triggerContent}
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent
            id={submenuId}
            data-slot="sidebar-menu-collapsible-content"
          >
            {children}
          </CollapsibleContent>
        </Collapsible>
      </SidebarMenuItem>
    );
  }

  const popoverTrigger = (
    <PopoverTrigger asChild>
      <button
        ref={ref}
        type="button"
        data-slot="sidebar-menu-button"
        data-active={isActive || undefined}
        data-state={flyoutOpen ? "open" : "closed"}
        aria-label={accessibleLabel}
        aria-haspopup="dialog"
        aria-expanded={flyoutOpen}
        aria-controls={flyoutOpen ? flyoutId : undefined}
        className={cn(sidebarMenuButtonVariants(), className)}
        {...buttonProps}
      >
        {triggerContent}
      </button>
    </PopoverTrigger>
  );

  const triggerWithTooltip = tooltipContent ? (
    <Tooltip open={flyoutOpen ? false : undefined}>
      <TooltipTrigger asChild>{popoverTrigger}</TooltipTrigger>
      <TooltipContent side="right">{tooltipContent}</TooltipContent>
    </Tooltip>
  ) : (
    popoverTrigger
  );

  return (
    <SidebarMenuItem
      data-slot="sidebar-menu-item"
      data-state={flyoutOpen ? "open" : "closed"}
    >
      <Popover open={flyoutOpen} onOpenChange={setFlyoutOpen}>
        {triggerWithTooltip}
        <PopoverContent
          id={flyoutId}
          side="right"
          align="start"
          sideOffset={8}
          role="dialog"
          aria-label={accessibleLabel}
          aria-labelledby={accessibleLabel ? undefined : flyoutLabelId}
          portalContainer={flyoutContainer}
          tabIndex={-1}
          className={cn(
            "w-56 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-md outline-none",
            flyoutClassName
          )}
          onOpenAutoFocus={handleFlyoutOpenAutoFocus}
          onKeyDown={handleFlyoutKeyDown}
          onClick={handleFlyoutClick}
        >
          <div ref={flyoutRef} tabIndex={-1} data-slot="sidebar-menu-flyout" className="grid gap-1 outline-none">
            <div
              id={flyoutLabelId}
              data-slot="sidebar-menu-flyout-label"
              className="px-2 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              {label}
            </div>
            <div className="[&_[data-slot=sidebar-menu-sub]]:mx-0 [&_[data-slot=sidebar-menu-sub]]:translate-x-0 [&_[data-slot=sidebar-menu-sub]]:border-l-0 [&_[data-slot=sidebar-menu-sub]]:px-0 [&_[data-slot=sidebar-menu-sub-button]]:translate-x-0">
              {children}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </SidebarMenuItem>
  );
}

function SidebarTrigger({
  className,
  onClick,
  messages,
  "aria-label": ariaLabel,
  title,
  ...props
}: React.ComponentProps<typeof Button> & { messages?: Partial<SidebarMessages> }) {
  const { toggle, open, mobileOpen, isMobile, state, sidebarId } = useSidebar();
  const expanded = isMobile ? mobileOpen : open;
  const t = { ...defaultSidebarMessages, ...messages };
  return (
    <Button
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon"
      className={cn("size-8", className)}
      aria-label={ariaLabel ?? t.toggleLabel}
      aria-expanded={expanded}
      aria-controls={sidebarId}
      aria-keyshortcuts="Meta+B Control+B"
      data-state={state}
      title={title ?? t.toggleTitle}
      onClick={(e) => { onClick?.(e); toggle(); }}
      {...props}>
      <PanelLeft />
    </Button>
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sidebar-inset" className={cn("relative flex min-w-0 flex-1 flex-col bg-background", className)} {...props} />;
}

export {
  SidebarProvider,
  useSidebar,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarMenuCollapsible,
  SidebarTrigger,
  SidebarInset,
};
