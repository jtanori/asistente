"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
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
  SidebarMenuCollapsible,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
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
import { ASSISTANT_TABS, parseAssistantTab } from "@/lib/assistant-tabs";
import {
  KNOWLEDGE_VIEWS,
  knowledgeViewHref,
  parseKnowledgeView,
} from "@/lib/knowledge-views";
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

const HOME_DESTINATION: ShellDestination = {
  href: "/",
  labelKey: "nav.home",
  icon: Home,
};
const INBOX_DESTINATION: ShellDestination = {
  href: "/inbox",
  labelKey: "nav.inbox",
  icon: Inbox,
};
const CLIENTS_DESTINATION: ShellDestination = {
  href: "/leads",
  labelKey: "clients.title",
  icon: Users,
};
const CATALOG_DESTINATION: ShellDestination = {
  href: "/catalog",
  labelKey: "nav.catalog",
  icon: UtensilsCrossed,
};
const KNOWLEDGE_DESTINATION: ShellDestination = {
  href: "/knowledge",
  labelKey: "knowledge.title",
  icon: BookOpen,
};
const ASSISTANT_DESTINATION: ShellDestination = {
  href: "/assistant",
  labelKey: "nav.assistant",
  icon: Sparkles,
};
const MOBILE_DESTINATIONS: readonly ShellDestination[] = [
  HOME_DESTINATION,
  INBOX_DESTINATION,
  CLIENTS_DESTINATION,
  KNOWLEDGE_DESTINATION,
  ASSISTANT_DESTINATION,
];
const FLAT_SIDEBAR_DESTINATIONS: readonly ShellDestination[] = [
  HOME_DESTINATION,
  INBOX_DESTINATION,
  CLIENTS_DESTINATION,
  CATALOG_DESTINATION,
];
const SETTINGS_DESTINATION: ShellDestination = {
  href: "/settings",
  labelKey: "settings.title",
  icon: Settings,
};
const HELP_DESTINATION: ShellDestination = {
  href: "/help",
  labelKey: "nav.help",
  icon: CircleHelp,
};
const SHELL_DESTINATIONS: readonly ShellDestination[] = [
  HOME_DESTINATION,
  INBOX_DESTINATION,
  CLIENTS_DESTINATION,
  CATALOG_DESTINATION,
  KNOWLEDGE_DESTINATION,
  ASSISTANT_DESTINATION,
  HELP_DESTINATION,
  SETTINGS_DESTINATION,
];
type SidebarGroupId = "knowledge" | "assistant" | "settings";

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
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(defaultOpen);
  const knowledgeActive = parseKnowledgeView(searchParams.get("view"));
  const assistantActive = parseAssistantTab(searchParams.get("tab"));
  const inKnowledge = pathname === "/knowledge" || pathname.startsWith("/knowledge/");
  const inAssistant = pathname === "/assistant" || pathname.startsWith("/assistant/");
  const inSettings = pathname === "/settings" || pathname.startsWith("/settings/");
  const activeGroup: SidebarGroupId | null = inKnowledge
    ? "knowledge"
    : inAssistant
      ? "assistant"
      : inSettings
        ? "settings"
        : null;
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
    SHELL_DESTINATIONS.find((destination) =>
      isActive(pathname, destination.href),
    ) ?? null;
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";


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
                  {FLAT_SIDEBAR_DESTINATIONS.map((destination) => {
                    const Icon = destination.icon;
                    const active = isActive(pathname, destination.href);
                    return (
                      <SidebarMenuItem key={destination.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          aria-label={t(destination.labelKey)}
                          tooltip={t(destination.labelKey)}
                        >
                          <Link
                            href={destination.href}
                            aria-current={active ? "page" : undefined}
                            className="flex items-center gap-2"
                          >
                            <Icon aria-hidden="true" />
                            <span className="truncate group-data-[state=collapsed]:hidden">
                              {t(destination.labelKey)}
                            </span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                  <SidebarMenuCollapsible
                    label={t("knowledge.title")}
                    icon={<BookOpen aria-hidden="true" />}
                    isActive={inKnowledge}
                    tooltip={t("knowledge.title")}
                    key={`knowledge-${activeGroup === "knowledge" ? "active" : "inactive"}`}
                    defaultOpen={activeGroup === "knowledge"}
                  >
                    <SidebarMenuSub>
                      {KNOWLEDGE_VIEWS.map((view) => {
                        const active = inKnowledge && knowledgeActive === view.id;
                        return (
                          <SidebarMenuSubItem key={view.id}>
                            <SidebarMenuSubButton asChild isActive={active}>
                              <Link
                                href={knowledgeViewHref(view.id)}
                                aria-current={active ? "page" : undefined}
                              >
                                <span>{t(view.labelKey)}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                    </SidebarMenuSub>
                  </SidebarMenuCollapsible>
                  <SidebarMenuCollapsible
                    label={t("nav.assistant")}
                    icon={<Sparkles aria-hidden="true" />}
                    isActive={inAssistant}
                    tooltip={t("nav.assistant")}
                    key={`assistant-${activeGroup === "assistant" ? "active" : "inactive"}`}
                    defaultOpen={activeGroup === "assistant"}
                  >
                    <SidebarMenuSub>
                      {ASSISTANT_TABS.map((tab) => {
                        const active = inAssistant && assistantActive === tab.id;
                        return (
                          <SidebarMenuSubItem key={tab.id}>
                            <SidebarMenuSubButton asChild isActive={active}>
                              <Link
                                href={`/assistant?tab=${tab.id}`}
                                aria-current={active ? "page" : undefined}
                              >
                                <span>{t(tab.labelKey)}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                    </SidebarMenuSub>
                  </SidebarMenuCollapsible>
                </SidebarMenu>
              </SidebarGroup>
              <SidebarGroup className="border-t border-sidebar-border pt-3">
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
                  <SidebarMenuCollapsible
                    label={t("settings.title")}
                    icon={<Settings aria-hidden="true" />}
                    isActive={inSettings}
                    tooltip={t("settings.title")}
                    key={`settings-${activeGroup === "settings" ? "active" : "inactive"}`}
                    defaultOpen={activeGroup === "settings"}
                  >
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton
                          asChild
                          isActive={pathname === "/settings"}
                        >
                          <Link
                            href="/settings"
                            aria-current={
                              pathname === "/settings" ? "page" : undefined
                            }
                          >
                            <span>{t("nav.settingsSystem")}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      {canSeeLegal ? (
                        <SidebarMenuSubItem>
                          <SidebarMenuSubButton
                            asChild
                            isActive={
                              pathname === "/settings/legal" ||
                              pathname.startsWith("/settings/legal/")
                            }
                          >
                            <Link
                              href="/settings/legal"
                              aria-current={
                                pathname === "/settings/legal" ||
                                pathname.startsWith("/settings/legal/")
                                  ? "page"
                                  : undefined
                              }
                            >
                              <span>{t("nav.settingsLegal")}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ) : null}
                    </SidebarMenuSub>
                  </SidebarMenuCollapsible>
                </SidebarMenu>
              </SidebarGroup>
            </nav>
          </SidebarContent>
        </Sidebar>
        <SidebarInset>
          <header className="sticky top-0 z-(--z-header) flex h-16 shrink-0 items-center gap-2 border-b border-border bg-card px-4">
            <SidebarTrigger
              className="shrink-0"
              messages={{
                toggleLabel: t("nav.toggleSidebar"),
                toggleTitle: t("nav.toggleSidebarTitle"),
              }}
            />
            <Separator orientation="vertical" className="h-5" />
            {pathname === "/inbox" || pathname === "/leads" ? (
              <h1
                data-slot="shell-page-title"
                className="min-w-0 flex-1 truncate text-lg font-semibold leading-7 text-foreground"
              >
                {activeDestination ? t(activeDestination.labelKey) : ""}
              </h1>
            ) : (
              <span
                data-slot="shell-page-title"
                className="min-w-0 flex-1 truncate text-lg font-semibold leading-7 text-foreground"
              >
                {activeDestination ? t(activeDestination.labelKey) : ""}
              </span>
            )}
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
                          ? "font-medium text-link"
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
