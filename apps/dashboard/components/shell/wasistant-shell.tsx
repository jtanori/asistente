"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  SIDEBAR_STATE_COOKIE,
  SIDEBAR_STATE_MAX_AGE_SECONDS,
  sidebarCookieValue,
} from "@/lib/sidebar-state";
import type { MessageKey } from "@/lib/i18n";
import {
  BookOpen,
  CircleHelp,
  Home,
  Inbox,
  Settings,
  Sparkles,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { ShellAccountMenu } from "./shell-account-menu";
import { ShellHealthIndicator } from "./shell-health-indicator";

type ShellDestination = {
  href: string;
  labelKey: MessageKey;
  icon: LucideIcon;
};

const PRIMARY_DESTINATIONS: readonly ShellDestination[] = [
  { href: "/", labelKey: "nav.home", icon: Home },
  { href: "/inbox", labelKey: "nav.inbox", icon: Inbox },
  { href: "/leads", labelKey: "clients.title", icon: Users },
  { href: "/knowledge", labelKey: "knowledge.title", icon: BookOpen },
  { href: "/assistant", labelKey: "nav.assistant", icon: Sparkles },
];

const MOBILE_DESTINATIONS = [...PRIMARY_DESTINATIONS];
const SETTINGS_DESTINATION: ShellDestination = {
  href: "/settings",
  labelKey: "settings.title",
  icon: Settings,
};
const CATALOG_DESTINATION: ShellDestination = {
  href: "/catalog",
  labelKey: "nav.catalog",
  icon: UtensilsCrossed,
};
const HELP_DESTINATION: ShellDestination = {
  href: "/help",
  labelKey: "nav.help",
  icon: CircleHelp,
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function WasistantShell({
  children,
  defaultOpen = true,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(defaultOpen);
  function handleSidebarOpenChange(next: boolean) {
    setSidebarOpen(next);
    try {
      document.cookie = `${SIDEBAR_STATE_COOKIE}=${sidebarCookieValue(next)}; path=/; max-age=${SIDEBAR_STATE_MAX_AGE_SECONDS}; SameSite=Lax`;
    } catch {
      // Storage unavailable: sidebar still works for this session.
    }
  }
  const { user, loading, error, refresh } = useAppShell();
  const wordmark = user?.tenantName?.trim() || "Wasistant";
  const activeDestination =
    [
      ...PRIMARY_DESTINATIONS,
      CATALOG_DESTINATION,
      HELP_DESTINATION,
      SETTINGS_DESTINATION,
    ].find((destination) => isActive(pathname, destination.href)) ?? null;

  return (
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={handleSidebarOpenChange}
    >
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-(--z-modal) focus:rounded-lg focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
      >
        {t("app.skipLink")}
      </a>
      <div className="flex h-svh w-full overflow-hidden bg-background text-foreground">
        <Sidebar>
          <SidebarHeader>
            <Link
              href="/"
              aria-label={t("header.wordmarkAria", { name: wordmark })}
              aria-busy={loading || undefined}
              className="flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <span
                aria-hidden="true"
                className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground"
              >
                W
              </span>
              <span className="grid min-w-0 group-data-[state=collapsed]:hidden">
                <span className="truncate text-sm font-semibold leading-tight text-sidebar-foreground">
                  {wordmark}
                </span>
                <span className="truncate text-xs leading-tight text-muted-foreground">
                  Wasistant
                </span>
              </span>
            </Link>
            {loading && !user ? (
              <span role="status" className="sr-only">
                {t("common.loading")}
              </span>
            ) : null}
          </SidebarHeader>
          <SidebarContent>
            {error && !user ? (
              <div
                role="alert"
                className="mx-2 grid gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive group-data-[state=collapsed]:hidden"
              >
                <span>{t("shell.error.userLoad")}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 w-fit"
                  onClick={() => {
                    void refresh();
                  }}
                >
                  {t("common.retry")}
                </Button>
              </div>
            ) : null}
            <nav
              aria-label={t("nav.sections")}
              className="flex min-h-0 flex-1 flex-col gap-4"
            >
            <SidebarGroup>
              <SidebarGroupLabel>{t("nav.sections")}</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/")}
                    aria-label={t("nav.home")}
                    tooltip={t("nav.home")}
                  >
                    <Link
                      href="/"
                      aria-current={isActive(pathname, "/") ? "page" : undefined}
                      className="flex items-center gap-2"
                    >
                      <Home aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("nav.home")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/inbox")}
                    aria-label={t("nav.inbox")}
                    tooltip={t("nav.inbox")}
                  >
                    <Link
                      href="/inbox"
                      aria-current={isActive(pathname, "/inbox") ? "page" : undefined}
                      className="flex items-center gap-2"
                    >
                      <Inbox aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("nav.inbox")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/leads")}
                    aria-label={t("clients.title")}
                    tooltip={t("clients.title")}
                  >
                    <Link
                      href="/leads"
                      aria-current={isActive(pathname, "/leads") ? "page" : undefined}
                      className="flex items-center gap-2"
                    >
                      <Users aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("clients.title")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/catalog")}
                    aria-label={t("nav.catalog")}
                    tooltip={t("nav.catalog")}
                  >
                    <Link
                      href="/catalog"
                      aria-current={isActive(pathname, "/catalog") ? "page" : undefined}
                      className="flex items-center gap-2"
                    >
                      <UtensilsCrossed aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("nav.catalog")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/knowledge")}
                    aria-label={t("knowledge.title")}
                    tooltip={t("knowledge.title")}
                  >
                    <Link
                      href="/knowledge"
                      aria-current={isActive(pathname, "/knowledge") ? "page" : undefined}
                      className="flex items-center gap-2"
                    >
                      <BookOpen aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("knowledge.title")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/assistant")}
                    aria-label={t("nav.assistant")}
                    tooltip={t("nav.assistant")}
                  >
                    <Link
                      href="/assistant"
                      aria-current={isActive(pathname, "/assistant") ? "page" : undefined}
                      className="flex items-center gap-2"
                    >
                      <Sparkles aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("nav.assistant")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/help")}
                    aria-label={t("nav.help")}
                    tooltip={t("nav.help")}
                  >
                    <Link
                      href="/help"
                      aria-current={
                        isActive(pathname, "/help") ? "page" : undefined
                      }
                      className="flex items-center gap-2"
                    >
                      <CircleHelp aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("nav.help")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, "/settings")}
                    aria-label={t("settings.title")}
                    tooltip={t("settings.title")}
                  >
                    <Link
                      href="/settings"
                      aria-current={
                        isActive(pathname, "/settings") ? "page" : undefined
                      }
                      className="flex items-center gap-2"
                    >
                      <Settings aria-hidden="true" />
                      <span className="truncate group-data-[state=collapsed]:hidden">
                        {t("settings.title")}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
            </nav>
          </SidebarContent>
        </Sidebar>
        <SidebarInset>
          <header className="sticky top-0 z-(--z-header) flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-sm">
            <SidebarTrigger
              className="shrink-0"
              messages={{
                toggleLabel: t("nav.toggleSidebar"),
                toggleTitle: t("nav.toggleSidebarTitle"),
              }}
            />
            <Separator orientation="vertical" className="h-5" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
              {activeDestination ? t(activeDestination.labelKey) : ""}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <ShellHealthIndicator />
              <ShellAccountMenu />
            </div>
          </header>
          <main
            id="contenido"
            tabIndex={-1}
            className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto pb-[calc(4rem+env(safe-area-inset-bottom))] outline-none md:pb-0"
          >
            {children}
          </main>
          <nav
            aria-label={t("nav.main")}
            className="fixed inset-x-0 bottom-0 z-(--z-sticky) border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
          >
            <ul className="grid grid-cols-5">
              {MOBILE_DESTINATIONS.map((destination) => {
                const active = isActive(pathname, destination.href);
                const Icon = destination.icon;
                return (
                  <li key={destination.href} className="min-w-0">
                    <Link
                      href={destination.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] leading-none transition-colors motion-reduce:transition-none",
                        active
                          ? "font-medium text-primary"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span className="max-w-full truncate">
                        {t(destination.labelKey)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
