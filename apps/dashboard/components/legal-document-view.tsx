"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { PublicDocumentPage } from "@/components/public-pages-block";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { MessageKey } from "@/lib/i18n";
import {
  formatLegalDate,
  LEGAL_DOC_LABEL_KEYS,
  LEGAL_DOC_SLUGS,
} from "@/lib/legal-format";
import type {
  LegalDocSlug,
  LegalLocale,
  LegalSettings,
  LegalStatus,
} from "@/lib/legal-format";

export type LegalDocKey = "privacy-policy" | "terms" | "data-rights";

const HEADING_KEYS: Record<LegalDocKey, MessageKey> = {
  "privacy-policy": "legal.privacy.heading",
  terms: "legal.terms.heading",
  "data-rights": "legal.dataRights.heading",
};

function LanguageSection({
  heading,
  content,
  locale,
}: {
  heading: string;
  content: ReactNode;
  locale: LegalLocale;
}) {
  return (
    <section id={`${locale}-content`} lang={locale} className="grid gap-3">
      <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
      <div className="grid gap-3">{content}</div>
    </section>
  );
}

function ArcoContactSection({
  settings,
  t,
}: {
  settings: LegalSettings;
  t: (key: MessageKey) => string;
}) {
  const { arcoEmail, arcoAddress, privacyPhone, dpoName, dpoEmail, dpoPhone } =
    settings;
  const hasContact = Boolean(
    arcoEmail?.trim() ||
      arcoAddress?.trim() ||
      privacyPhone?.trim() ||
      dpoName?.trim() ||
      dpoEmail?.trim() ||
      dpoPhone?.trim(),
  );
  if (!hasContact) return null;

  const phone = privacyPhone?.trim() || dpoPhone?.trim();
  const phoneHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;

  return (
    <section
      data-legal-arco-info
      aria-labelledby="arco-contact-title"
      className="grid gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm"
    >
      <h2
        id="arco-contact-title"
        className="text-xl font-semibold tracking-tight"
      >
        {t("legal.dataRights.contactTitle")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t("legal.dataRights.contactIntro")}
      </p>
      <dl className="grid gap-2 text-sm">
        {arcoEmail?.trim() ? (
          <div className="grid gap-0.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline">
            <dt className="text-muted-foreground">
              {t("legal.dataRights.contactEmail")}
            </dt>
            <dd className="break-words">
              <a
                href={`mailto:${arcoEmail.trim()}`}
                className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
              >
                {arcoEmail.trim()}
              </a>
            </dd>
          </div>
        ) : null}
        {arcoAddress?.trim() ? (
          <div className="grid gap-0.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline">
            <dt className="text-muted-foreground">
              {t("legal.dataRights.contactAddress")}
            </dt>
            <dd className="break-words">{arcoAddress.trim()}</dd>
          </div>
        ) : null}
        {phone && phoneHref ? (
          <div className="grid gap-0.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline">
            <dt className="text-muted-foreground">
              {t("legal.dataRights.contactPhone")}
            </dt>
            <dd className="break-words">
              <a
                href={phoneHref}
                className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
              >
                {phone}
              </a>
            </dd>
          </div>
        ) : null}
        {dpoName?.trim() || dpoEmail?.trim() || dpoPhone?.trim() ? (
          <div className="grid gap-0.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-baseline">
            <dt className="text-muted-foreground">
              {t("legal.dataRights.contactDpo")}
            </dt>
            <dd className="grid gap-0.5 break-words">
              {dpoName?.trim() ? <span>{dpoName.trim()}</span> : null}
              {dpoEmail?.trim() ? (
                <a
                  href={`mailto:${dpoEmail.trim()}`}
                  className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
                >
                  {dpoEmail.trim()}
                </a>
              ) : null}
              {dpoPhone?.trim() ? (
                <a
                  href={`tel:${dpoPhone.trim().replace(/[^\d+]/g, "")}`}
                  className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
                >
                  {dpoPhone.trim()}
                </a>
              ) : null}
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}

export function LegalDocumentView({
  docKey,
  status,
  settings,
  esContent,
  enContent,
}: {
  docKey: LegalDocSlug;
  status: LegalStatus;
  settings: LegalSettings;
  esContent?: ReactNode;
  enContent?: ReactNode;
}) {
  const { locale, t } = useI18n();
  const nav = LEGAL_DOC_SLUGS.map((slug) => ({
    id: slug,
    label: t(LEGAL_DOC_LABEL_KEYS[slug]),
    href: `/${slug}`,
  }));
  const rawUpdatedAt = settings.lastUpdated?.trim();
  const updatedAt = rawUpdatedAt
    ? formatLegalDate(rawUpdatedAt, locale)
    : undefined;

  return (
    <PublicDocumentPage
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
      title={t(HEADING_KEYS[docKey])}
      meta={updatedAt ? { updatedAt } : undefined}
      className="legal-public-page"
    >
      {status !== "approved" ? (
        <Alert variant="warning" data-legal-draft>
          <AlertTitle>{t("legal.draftTitle")}</AlertTitle>
          <AlertDescription className="text-foreground">
            {t("legal.draftNotice")}
          </AlertDescription>
        </Alert>
      ) : null}
      {docKey === "data-rights" ? (
        <ArcoContactSection settings={settings} t={t} />
      ) : null}
      {esContent ? (
        <LanguageSection
          heading={t("legal.spanishSection")}
          content={esContent}
          locale="es"
        />
      ) : null}
      {enContent ? (
        <LanguageSection
          heading={t("legal.englishSection")}
          content={enContent}
          locale="en"
        />
      ) : null}
    </PublicDocumentPage>
  );
}
