"use client";

import Link from "next/link";
import { PublicPageLayout } from "@/components/public-pages-block";
import { useI18n } from "@/components/i18n-provider";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { MessageKey } from "@/lib/i18n";

interface OpenSourceProject {
  id: string;
  name: string;
  href: string;
  descriptionKey: MessageKey;
}

const PROJECTS: OpenSourceProject[] = [
  {
    id: "acme-ui",
    name: "ACME-UI",
    href: "https://github.com/jtanori/acme-ui",
    descriptionKey: "openSource.project.acmeUi.description",
  },
  {
    id: "secretweaver",
    name: "SecretWeaver",
    href: "https://github.com/jtanori/SecretSurfer",
    descriptionKey: "openSource.project.secretWeaver.description",
  },
  {
    id: "rust-admin",
    name: "Rust-Admin",
    href: "https://github.com/jtanori/rust-admin",
    descriptionKey: "openSource.project.rustAdmin.description",
  },
];

const LEGAL_LINKS: Array<{ id: string; href: string; labelKey: MessageKey }> = [
  { id: "privacy-policy", href: "/privacy-policy", labelKey: "link.privacy" },
  { id: "terms", href: "/terms", labelKey: "link.terms" },
  { id: "data-rights", href: "/data-rights", labelKey: "link.dataRights" },
];

export function OpenSourcePage() {
  const { t } = useI18n();
  const nav = LEGAL_LINKS.map((link) => ({
    id: link.id,
    href: link.href,
    label: t(link.labelKey),
  }));

  return (
    <PublicPageLayout
      brand={
        <span className="text-base font-semibold leading-none text-foreground">
          <span aria-hidden="true" className="text-brand-terracotta">
            ✦
          </span>{" "}
          Wasistant
        </span>
      }
      nav={nav}
      linkComponent={Link}
      messages={{
        navLabel: t("publicPages.navLabel"),
        metaUpdatedPrefix: t("publicPages.metaUpdated"),
        metaEffectivePrefix: t("publicPages.metaEffective"),
        metaVersionPrefix: t("publicPages.metaVersion"),
      }}
      title={t("openSource.title")}
      description={t("openSource.description")}
      className="open-source-public-page"
    >
      <section aria-labelledby="open-source-projects" className="grid gap-4">
        <h2
          id="open-source-projects"
          className="text-xl font-semibold tracking-tight"
        >
          {t("openSource.projectsHeading")}
        </h2>
        <div
          data-slot="open-source-projects"
          className="grid gap-4 sm:grid-cols-2"
        >
          {PROJECTS.map((project) => (
            <Card key={project.id} data-project={project.id}>
              <CardHeader>
                <CardTitle>
                  <h3 className="text-base font-semibold leading-none">
                    {project.name}
                  </h3>
                </CardTitle>
                <CardDescription>{t(project.descriptionKey)}</CardDescription>
              </CardHeader>
              <CardContent>
                <a
                  href={project.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("openSource.repositoryLabel", {
                    name: project.name,
                  })}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {t("openSource.repository")}
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </PublicPageLayout>
  );
}
