"use client";

import { useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { PageCard, PageLayout } from "@/components/acme/page";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { filterHelpSections, HELP_SECTIONS } from "@/lib/help-sections";

export function HelpScreen() {
  const { t } = useI18n();
  const { user } = useAppShell();
  const [query, setQuery] = useState("");
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";
  const searching = query.trim().length > 0;
  const visibleSections = filterHelpSections(HELP_SECTIONS, query, t);

  return (
    <PageLayout
      title={t("help.title")}
      description={t("help.description")}
      contentClassName="gap-4"
    >
      <div className="grid gap-2 rounded-lg border border-border bg-inset p-3">
        <label htmlFor="help-search" className="text-sm font-medium text-foreground">
          {t("help.search.label")}
        </label>
        <Input
          id="help-search"
          type="search"
          value={query}
          placeholder={t("help.search.placeholder")}
          onChange={(event) => setQuery(event.target.value)}
        />
        {searching ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-secondary-text" aria-live="polite">
              {t("help.search.count", { count: visibleSections.length })}
            </p>
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs"
              onClick={() => setQuery("")}
            >
              {t("help.search.clear")}
            </Button>
          </div>
        ) : null}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label={t("help.nav.aria")}
          data-slot="help-nav"
          className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:flex-col lg:overflow-visible"
        >
          {visibleSections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground motion-reduce:transition-none"
            >
              {t(section.titleKey)}
            </a>
          ))}
        </nav>
        <div className="grid min-w-0 gap-4">
          {searching && visibleSections.length === 0 ? (
            <PageCard>
              <div className="grid gap-3">
                <h2 className="text-base font-semibold">
                  {t("help.search.resultsTitle")}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t("help.search.none", { query: query.trim() })}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{t("help.search.try")}</span>
                  {(
                    [
                      "help.search.suggestion.whatsapp",
                      "help.search.suggestion.status",
                      "help.search.suggestion.integrations",
                    ] as const
                  ).map((key) => (
                    <Button
                      key={key}
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setQuery(t(key))}
                    >
                      {t(key)}
                    </Button>
                  ))}
                </div>
              </div>
            </PageCard>
          ) : null}
          {visibleSections.map((section) => (
            <PageCard
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-title`}
            >
              <div className="grid gap-2">
                <h2
                  id={`${section.id}-title`}
                  className="text-base font-semibold"
                >
                  {t(section.titleKey)}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t(section.bodyKey)}
                </p>
                <p className="text-sm leading-relaxed">
                  <span className="font-medium">{t("help.nextLabel")}: </span>
                  {t(section.nextKey)}
                </p>
                <Link
                  href={section.href}
                  className="w-fit text-sm font-medium text-link underline underline-offset-2"
                >
                  {t(section.linkKey)}
                </Link>
                {section.id === "account" ? (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <Link
                      href="/privacy-policy"
                      className="text-link underline underline-offset-2"
                    >
                      {t("link.privacy")}
                    </Link>
                    <Link
                      href="/terms"
                      className="text-link underline underline-offset-2"
                    >
                      {t("link.terms")}
                    </Link>
                    <Link
                      href="/data-rights"
                      className="text-link underline underline-offset-2"
                    >
                      {t("link.dataRights")}
                    </Link>
                    {canSeeLegal ? (
                      <Link
                        href="/settings/legal"
                        className="text-link underline underline-offset-2"
                      >
                        {t("header.menu.legal")}
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </PageCard>
          ))}
          <p className="text-xs text-muted-foreground">{t("help.footer")}</p>
        </div>
      </div>
    </PageLayout>
  );
}
