"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useAppShell, useShellHealth, useTenantTimezone } from "@/components/app-shell-provider";
import { OnboardingBanner } from "@/components/assistant/onboarding-banner";
import { PreviewSheet } from "@/components/assistant/preview-sheet";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyTitle,
} from "@/components/acme/empty";
import { PageLayout } from "@/components/acme/page";
import { Skeleton } from "@/components/acme/skeleton";
import { OperationalStatusBadge } from "@/components/ui/status";
import { DataState } from "@/components/acme/data-state";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import { deriveHomeNextSteps, homeNextStepDescription } from "@/lib/home-next-steps";
import type { Summary } from "@/lib/types";
import {
  HEALTH_STATUS_KEYS,
  HomeHealthCard,
  healthReasonText,
} from "./home-health-card";

const SUMMARY_CARD_CLASS =
  "block h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function normalizeSummary(data: Summary): Summary {
  return {
    ...data,
    pendingReservations: data.pendingReservations ?? 0,
    knowledgeGaps: data.knowledgeGaps ?? 0,
    knowledgeDrafts: data.knowledgeDrafts ?? 0,
  };
}

function HomeNextStepsCard({ summary }: { summary: Summary }) {
  const { t } = useI18n();
  const steps = deriveHomeNextSteps(summary);
  return (
    <Card
      data-slot="home-next-steps"
      className={steps.length > 0 ? "border-warning-border" : "border-success-border"}
    >
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle role="heading" aria-level={2} className="text-base">
            {t("home.nextSteps.title")}
          </CardTitle>
          <OperationalStatusBadge tone={steps.length > 0 ? "warning" : "success"}>
            {steps.length}
          </OperationalStatusBadge>
        </div>
        <CardDescription>{t("home.nextSteps.description")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {steps.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {steps.map((step) => {
              const stripe =
                step.id === "handoffs" || step.id === "pendingReservations"
                  ? "border-l-warning"
                  : step.id === "failedMessages"
                    ? "border-l-destructive"
                    : "border-l-info";
              return (
                <li key={step.id}>
                  <Link
                    href={step.href}
                    data-step-id={step.id}
                    className={`block rounded-lg border border-border border-l-[3px] bg-card p-3 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${stripe}`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {t(step.titleKey)}
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                        {step.count}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {homeNextStepDescription(step, t, summary)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm font-medium text-foreground">
              {t("home.nextSteps.emptyTitle")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("home.nextSteps.emptyDescription")}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { href: "/catalog", label: t("home.nextSteps.openCatalog") },
                { href: "/knowledge", label: t("home.nextSteps.openKnowledge") },
                { href: "/assistant", label: t("home.nextSteps.openAssistant") },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function HomeScreen() {
  const { locale, t } = useI18n();
  const { user } = useAppShell();
  const { health } = useShellHealth();
  const tenantTimezone = useTenantTimezone();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const summarySeq = useRef(0);

  const loadSummary = useCallback(() => {
    const seq = ++summarySeq.current;
    api<Summary>("dashboard/summary")
      .then((data) => {
        if (seq !== summarySeq.current) return;
        setSummary(normalizeSummary(data));
        setError(null);
      })
      .catch((cause: unknown) => {
        if (seq !== summarySeq.current) return;
        const fallback = t("summary.loadError");
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        if (seq === summarySeq.current) setLoading(false);
      });
  }, [t]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  function refreshSummary() {
    setLoading(true);
    setError(null);
    loadSummary();
  }

  const summaryStatus =
    loading && !summary ? "pending" : error && !summary ? "error" : "success";
  const healthTone =
    health?.status === "disconnected"
      ? "destructive"
      : health?.status === "attention"
        ? "warning"
        : "info";

  return (
    <PageLayout
      contentClassName="gap-6"
      title={t("home.title")}
      description={
        user
          ? `${t("home.greeting", { name: user.fullName })} · ${t("home.description")}`
          : t("home.description")
      }
      actions={
        <>
          <PreviewSheet
            open={previewOpen}
            onOpenChange={setPreviewOpen}
            trigger={
              <Button type="button" size="sm">
                {t("preview.title")}
              </Button>
            }
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshSummary}
            loading={loading && Boolean(summary)}
            disabled={loading && !summary}
          >
            {loading && summary ? t("common.refreshing") : t("home.refreshSummary")}
          </Button>
        </>
      }
    >

      {health && health.status !== "operational" ? (
        <Alert variant={healthTone} data-slot="home-health-alert">
          <AlertTitle>{t(HEALTH_STATUS_KEYS[health.status])}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>
              {health.reasons.length > 0
                ? health.reasons
                    .map((reason) => healthReasonText(reason, health, t))
                    .join(" ")
                : t("health.card.title")}
            </span>
            <Link
              href="/settings#estado"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {t("home.health.viewStatus")}
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      <OnboardingBanner variant="acme" />

      {summary ? <HomeNextStepsCard summary={summary} /> : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="grid gap-4" aria-labelledby="home-summary-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="home-summary-title" className="text-base font-semibold">
            {t("home.metrics.sectionTitle")}
          </h2>
        </div>

        {error && summary ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center gap-2">
              <span>{error}</span>
              <Button type="button" variant="outline" size="sm" onClick={refreshSummary}>
                {t("common.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        <DataState<Summary>
          status={summaryStatus}
          data={summary ?? undefined}
          isEmpty={(data) =>
            data.openConversations === 0 &&
            data.automatedConversations === 0 &&
            data.activeHandoffs === 0 &&
            data.newLeads === 0 &&
            data.failedMessages === 0 &&
            data.pendingReservations === 0 &&
            data.knowledgeGaps === 0 &&
            data.knowledgeDrafts === 0 &&
            !data.lastEventAt
          }
          onRetry={refreshSummary}
          messages={{
            title: t("home.summaryErrorTitle"),
            description: error ?? t("home.summaryErrorDescription"),
            retryLabel: t("common.retry"),
            retryingLabel: t("common.refreshing"),
          }}
          loading={
            <div role="status" aria-busy="true" className="grid gap-4">
              <span className="text-sm text-muted-foreground">
                {t("summary.loading")}
              </span>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            </div>
          }
          empty={
            <Empty>
              <EmptyTitle>{t("home.empty.title")}</EmptyTitle>
              <EmptyDescription>{t("home.empty.description")}</EmptyDescription>
              <EmptyContent>
                <Link
                  href="/inbox"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {t("summary.viewInbox")}
                </Link>
              </EmptyContent>
            </Empty>
          }
        >
          {(data) => (
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Link href="/inbox" className={SUMMARY_CARD_CLASS}>
                  <Card variant="interactive" className="h-full">
                    <CardHeader className="p-4 pb-2">
                      <CardDescription>{t("summary.cards.openConversations")}</CardDescription>
                      <CardTitle
                        role="heading"
                        aria-level={3}
                        className="text-3xl font-semibold tabular-nums"
                      >
                        {formatNumber(data.openConversations, locale)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-1 px-4 pb-4 pt-0">
                      <p className="text-xs text-muted-foreground">
                        {t("home.metrics.openConversations.definition")}
                      </p>
                      <span className="text-sm font-medium text-link">
                        {t("summary.viewInbox")}
                      </span>
                    </CardContent>
                  </Card>
                </Link>

                <Link href="/inbox?owner=automated" className={SUMMARY_CARD_CLASS}>
                  <Card variant="interactive" className="h-full">
                    <CardHeader className="p-4 pb-2">
                      <CardDescription>{t("summary.cards.withAssistant")}</CardDescription>
                      <CardTitle
                        role="heading"
                        aria-level={3}
                        className="text-3xl font-semibold tabular-nums"
                      >
                        {formatNumber(data.automatedConversations, locale)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-1 px-4 pb-4 pt-0">
                      <p className="text-xs text-muted-foreground">
                        {t("home.metrics.withAssistant.definition")}
                      </p>
                      <span className="text-sm font-medium text-link">
                        {t("summary.cards.withAssistantMeta")}
                      </span>
                    </CardContent>
                  </Card>
                </Link>

                <Card className="h-full">
                  <CardHeader className="p-4 pb-2">
                    <CardDescription>{t("summary.cards.activeHandoffs")}</CardDescription>
                    <CardTitle
                      role="heading"
                      aria-level={3}
                      className="text-3xl font-semibold tabular-nums"
                    >
                      {formatNumber(data.activeHandoffs, locale)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-1 px-4 pb-4 pt-0">
                    <p className="text-xs text-muted-foreground">
                      {t("home.metrics.activeHandoffs.definition")}
                    </p>
                    <span className="flex flex-wrap gap-3 text-sm font-medium">
                      <Link
                        href="/inbox?owner=handoff_requested"
                        className="text-link underline underline-offset-2"
                      >
                        {t("summary.cards.needsAttention")}
                      </Link>
                      <Link
                        href="/inbox?owner=human_owned"
                        className="text-link underline underline-offset-2"
                      >
                        {t("summary.cards.withMe")}
                      </Link>
                    </span>
                  </CardContent>
                </Card>

                <Link href="/leads" className={SUMMARY_CARD_CLASS}>
                  <Card variant="interactive" className="h-full">
                    <CardHeader className="p-4 pb-2">
                      <CardDescription>{t("summary.cards.newLeads")}</CardDescription>
                      <CardTitle
                        role="heading"
                        aria-level={3}
                        className="text-3xl font-semibold tabular-nums"
                      >
                        {formatNumber(data.newLeads, locale)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-1 px-4 pb-4 pt-0">
                      <p className="text-xs text-muted-foreground">
                        {t("home.metrics.newLeads.definition")}
                      </p>
                      <span className="text-sm font-medium text-link">
                        {t("summary.viewLeads")}
                      </span>
                    </CardContent>
                  </Card>
                </Link>

                <Link href="/leads" className={SUMMARY_CARD_CLASS}>
                  <Card variant="interactive" className="h-full">
                    <CardHeader className="p-4 pb-2">
                      <CardDescription>
                        {t("summary.cards.pendingReservations")}
                      </CardDescription>
                      <CardTitle
                        role="heading"
                        aria-level={3}
                        className="text-3xl font-semibold tabular-nums"
                      >
                        {formatNumber(data.pendingReservations, locale)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-1 px-4 pb-4 pt-0">
                      <p className="text-xs text-muted-foreground">
                        {data.pendingReservations === 0
                          ? t("home.metrics.pendingReservations.empty")
                          : t("home.metrics.pendingReservations.definition")}
                      </p>
                      <span className="text-sm font-medium text-link">
                        {t("summary.viewLeads")}
                      </span>
                    </CardContent>
                  </Card>
                </Link>

                <Card className="h-full" data-slot="home-knowledge-card">
                  <CardHeader className="p-4 pb-2">
                    <CardDescription>
                      {t("summary.cards.knowledgeImprovement")}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-2 px-4 pb-4 pt-0">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-0.5">
                        <span className="text-3xl font-semibold tabular-nums">
                          {formatNumber(data.knowledgeGaps, locale)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {t("home.metrics.knowledgeGaps.label")}
                        </span>
                      </div>
                      <div className="grid gap-0.5">
                        <span className="text-3xl font-semibold tabular-nums">
                          {formatNumber(data.knowledgeDrafts, locale)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {t("home.metrics.knowledgeDrafts.label")}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {data.knowledgeGaps === 0 && data.knowledgeDrafts === 0
                        ? t("home.metrics.knowledgeImprovement.empty")
                        : t("home.metrics.knowledgeImprovement.definition")}
                    </p>
                    <Link
                      href="/knowledge"
                      className="text-sm font-medium text-link underline underline-offset-2"
                    >
                      {t("summary.viewKnowledge")}
                    </Link>
                  </CardContent>
                </Card>

                <Card className="h-full">
                  <CardHeader className="p-4 pb-2">
                    <CardDescription>{t("summary.cards.failed")}</CardDescription>
                    <CardTitle
                      role="heading"
                      aria-level={3}
                      className="text-3xl font-semibold tabular-nums"
                    >
                      {formatNumber(data.failedMessages, locale)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-1 px-4 pb-4 pt-0">
                    <p className="text-xs text-muted-foreground">
                      {t("home.metrics.failedMessages.definition")}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <p className="text-xs text-muted-foreground">
                <span>{t("summary.lastEvent")}</span>{" "}
                {data.lastEventAt
                  ? formatDateTime(data.lastEventAt, tenantTimezone, locale)
                  : t("summary.noEvents")}
              </p>
            </div>
          )}
        </DataState>
      </section>

      <HomeHealthCard />
      </div>

    </PageLayout>
  );
}
