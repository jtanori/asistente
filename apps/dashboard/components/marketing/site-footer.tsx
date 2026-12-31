import Link from "next/link";
import type { MarketingChrome } from "./content-types";
import { MarketingNavLink } from "./shared";

export function SiteFooter({
  chrome,
  contactHref,
}: {
  chrome: MarketingChrome;
  contactHref: string;
}) {
  return (
    <footer
      data-slot="marketing-site-footer"
      className="border-t border-border bg-background py-12"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-8 px-4 sm:px-8">
        <div className="flex max-w-md flex-col gap-2">
          <span className="text-2xl font-bold text-foreground">Wasistant</span>
          <p className="text-sm text-muted-foreground">{chrome.footerTagline}</p>
        </div>
        <nav
          aria-label={chrome.footerNavLabel}
          className="flex max-w-2xl flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground"
        >
          {chrome.footerNav.map((item) => (
            <MarketingNavLink
              key={item.href}
              href={item.href}
              className="hover:text-foreground"
            >
              {item.label}
            </MarketingNavLink>
          ))}
          <MarketingNavLink href={contactHref} className="hover:text-foreground">
            {chrome.contactLabel}
          </MarketingNavLink>
          <Link href="/login" className="hover:text-foreground">
            {chrome.loginLabel}
          </Link>
          <Link
            href={chrome.languageSwitch.href}
            lang={chrome.languageSwitch.lang}
            hrefLang={chrome.languageSwitch.lang}
            className="hover:text-foreground"
          >
            {chrome.languageSwitch.label}
          </Link>
          {chrome.legalNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
