"use client";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SIDEBAR_STATE_COOKIE,
  SIDEBAR_STATE_MAX_AGE_SECONDS,
  sidebarCookieValue,
} from "@/lib/sidebar-state";
import { Button } from "@/components/ui/button";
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
      document.cookie = `${SIDEBAR_STATE_COOKIE}=${sidebarCookieValue(open)}; path=/; max-age=${SIDEBAR_STATE_MAX_AGE_SECONDS}; SameSite=Lax`;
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
      <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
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
  "flex w-full items-center gap-2 overflow-hidden rounded-md px-2 py-1.5 text-sm outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 group-data-[state=collapsed]:justify-center group-data-[state=collapsed]:px-0"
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
    <Comp
      data-slot="sidebar-menu-button"
      data-active={isActive || undefined}
      aria-label={tooltip}
      className={cn(sidebarMenuButtonVariants(), className)}
      {...props}
    />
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
  SidebarTrigger,
  SidebarInset,
};
