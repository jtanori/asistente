"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { PageCard, PageLayout } from "@/components/acme/page";
import type { MessageKey } from "@/lib/i18n";

interface HelpSection {
  id: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  nextKey: MessageKey;
  linkKey: MessageKey;
  href: string;
}

const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: "setup",
    titleKey: "help.section.setup.title",
    bodyKey: "help.section.setup.body",
    nextKey: "help.section.setup.next",
    linkKey: "help.section.setup.link",
    href: "/onboarding",
  },
  {
    id: "knowledge",
    titleKey: "help.section.knowledge.title",
    bodyKey: "help.section.knowledge.body",
    nextKey: "help.section.knowledge.next",
    linkKey: "help.section.knowledge.link",
    href: "/knowledge",
  },
  {
    id: "assistant",
    titleKey: "help.section.assistant.title",
    bodyKey: "help.section.assistant.body",
    nextKey: "help.section.assistant.next",
    linkKey: "help.section.assistant.link",
    href: "/assistant",
  },
  {
    id: "handoff",
    titleKey: "help.section.handoff.title",
    bodyKey: "help.section.handoff.body",
    nextKey: "help.section.handoff.next",
    linkKey: "help.section.handoff.link",
    href: "/assistant?tab=atencion-humana",
  },
  {
    id: "policies",
    titleKey: "help.section.policies.title",
    bodyKey: "help.section.policies.body",
    nextKey: "help.section.policies.next",
    linkKey: "help.section.policies.link",
    href: "/knowledge",
  },
  {
    id: "whatsapp",
    titleKey: "help.section.whatsapp.title",
    bodyKey: "help.section.whatsapp.body",
    nextKey: "help.section.whatsapp.next",
    linkKey: "help.section.whatsapp.link",
    href: "/settings#whatsapp",
  },
  {
    id: "account",
    titleKey: "help.section.account.title",
    bodyKey: "help.section.account.body",
    nextKey: "help.section.account.next",
    linkKey: "help.section.account.link",
    href: "/settings#cuenta",
  },
];

export function HelpScreen() {
  const { t } = useI18n();
  const { user } = useAppShell();
  const canSeeLegal =
    user?.platformRole === "admin" || user?.platformRole === "legal";

  return (
    <PageLayout
      title={t("help.title")}
      description={t("help.description")}
      contentClassName="gap-4"
    >
      <div className="grid items-start gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label={t("help.nav.aria")}
          data-slot="help-nav"
          className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:flex-col lg:overflow-visible"
        >
          {HELP_SECTIONS.map((section) => (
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
          {HELP_SECTIONS.map((section) => (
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
                  className="w-fit text-sm font-medium text-primary underline underline-offset-2"
                >
                  {t(section.linkKey)}
                </Link>
                {section.id === "account" ? (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <Link
                      href="/privacy-policy"
                      className="text-primary underline underline-offset-2"
                    >
                      {t("link.privacy")}
                    </Link>
                    <Link
                      href="/terms"
                      className="text-primary underline underline-offset-2"
                    >
                      {t("link.terms")}
                    </Link>
                    <Link
                      href="/data-rights"
                      className="text-primary underline underline-offset-2"
                    >
                      {t("link.dataRights")}
                    </Link>
                    {canSeeLegal ? (
                      <Link
                        href="/settings/legal"
                        className="text-primary underline underline-offset-2"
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
