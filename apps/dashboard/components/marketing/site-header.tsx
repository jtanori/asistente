import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MarketingChrome, MarketingNavItem } from "./content-types";
import { MarketingNavLink } from "./shared";

export function SiteHeader({
  chrome,
  brandHref = "/",
  loginHref = "/login",
  ctaHref = "#demo",
}: {
  chrome: MarketingChrome;
  brandHref?: string;
  loginHref?: string;
  ctaHref?: string;
}) {
  return (
    <header
      data-slot="marketing-site-header"
      className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur"
    >
      <div className="mx-auto flex min-h-20 w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-8 lg:flex-nowrap">
        <Link
          href={brandHref}
          className="inline-flex items-center gap-2.5 rounded-lg px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground"
          >
            ✦
          </span>
          <span className="text-2xl font-bold tracking-tight text-foreground">
            Wasistant
          </span>
        </Link>

        <nav
          aria-label={chrome.navLabel}
          className="order-3 flex w-full items-center gap-5 overflow-x-auto text-sm font-medium text-muted-foreground lg:order-none lg:w-auto lg:justify-center"
        >
          {chrome.nav.map((item: MarketingNavItem) => (
            <MarketingNavLink
              key={item.href}
              href={item.href}
              className="whitespace-nowrap transition-colors hover:text-foreground"
            >
              {item.label}
            </MarketingNavLink>
          ))}
        </nav>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:shrink-0">
          <Link
            href={loginHref}
            className="rounded-md px-2 py-2 text-sm font-medium text-foreground transition-colors hover:text-primary-hover"
          >
            {chrome.loginLabel}
          </Link>
          <Link
            href={chrome.languageSwitch.href}
            lang={chrome.languageSwitch.lang}
            hrefLang={chrome.languageSwitch.lang}
            className="rounded-md px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {chrome.languageSwitch.label}
          </Link>
          <MarketingNavLink
            href={ctaHref}
            className={buttonVariants({ size: "sm", className: "h-10 px-4" })}
          >
            {chrome.ctaLabel}
          </MarketingNavLink>
        </div>
      </div>
    </header>
  );
}
