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
  const queueTone = steps.length > 0 ? "warning" : "success";
  return (
    <Card
      data-slot="home-next-steps"
      className={steps.length > 0 ? "border-warning-border" : "border-success-border"}
    >
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle role="heading" aria-level={2} className="text-base">
            {steps.length > 0
              ? t("home.attention.title")
              : t("home.nextSteps.emptyTitle")}
          </CardTitle>
          <OperationalStatusBadge tone={queueTone}>
            {steps.length}
          </OperationalStatusBadge>
        </div>
        <CardDescription>
          {steps.length > 0
            ? t("home.attention.count", { count: String(steps.length) })
            : t("home.nextSteps.emptyDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {steps.length > 0 ? (
          <ul className="grid gap-2">
            {steps.map((step) => {
              const isHandoff = step.id === "handoffs";
              const isReservation = step.id === "pendingReservations";
              const isKnowledge = step.id === "knowledge";
              const stripe = isHandoff || isReservation
                ? "border-l-warning"
                : step.id === "failedMessages"
                  ? "border-l-destructive"
                  : "border-l-info";
              const badge = isHandoff
                ? t("home.attention.handoffBadge")
                : isReservation
                  ? t("home.attention.reservationBadge")
                  : null;
              const badgeTone = isHandoff || isReservation ? "warning" : "info";
              const cta = isHandoff
                ? t("home.attention.openInbox")
                : isReservation
                  ? t("home.attention.reviewRequest")
                  : isKnowledge
                    ? t("home.attention.openKnowledge")
                    : null;
              return (
                <li key={step.id}>
                  <Link
                    href={step.href}
                    data-step-id={step.id}
                    className={`grid gap-2 rounded-lg border border-border border-l-[3px] bg-card p-3 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${stripe}`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {t(step.titleKey)}
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        {badge ? (
                          <OperationalStatusBadge tone={badgeTone}>{badge}</OperationalStatusBadge>
                        ) : null}
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                          {step.count}
                        </span>
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {homeNextStepDescription(step, t, summary)}
                    </span>
                    {cta ? (
                      <span
                        className={buttonVariants({
                          variant: isHandoff ? "default" : "outline",
                          size: "sm",
                          className: "w-fit",
                        })}
                      >
                        {cta}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex flex-wrap gap-2">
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
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null);
  const summarySeq = useRef(0);

  const loadSummary = useCallback(() => {
    const seq = ++summarySeq.current;
    api<Summary>("dashboard/summary")
      .then((data) => {
        if (seq !== summarySeq.current) return;
        setSummary(normalizeSummary(data));
        setLastLoadedAt(new Date().toISOString());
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
        <span className="grid gap-0.5">
          <span>
            {user
              ? `${t("home.greeting", { name: user.fullName })} · ${t("home.description")}`
              : t("home.description")}
          </span>
          {lastLoadedAt ? (
            <span data-slot="home-freshness" className="text-xs text-muted-foreground">
              {t("home.freshness.at", {
                time: formatDateTime(lastLoadedAt, tenantTimezone, locale),
              })}
            </span>
          ) : null}
        </span>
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
            <div
              data-slot="home-summary"
              className="grid gap-0 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
            >
              <section className="grid gap-1 p-4" aria-label={t("home.summary.activity")}>
                <h3 className="pb-1 text-xs font-semibold uppercase tracking-wide text-secondary-text">
                  {t("home.summary.activity")}
                </h3>
                <Link
                  href="/inbox"
                  className="grid gap-1 rounded-lg px-2 py-2 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {t("summary.cards.openConversations")}
                    </span>
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {formatNumber(data.openConversations, locale)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("home.metrics.openConversations.definition")}
                  </span>
                  <span className="text-xs font-medium text-link">{t("summary.viewInbox")}</span>
                </Link>
                <Link
                  href="/inbox?owner=automated"
                  className="grid gap-1 rounded-lg px-2 py-2 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {t("summary.cards.withAssistant")}
                    </span>
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {formatNumber(data.automatedConversations, locale)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("home.metrics.withAssistant.definition")}
                  </span>
                  <span className="text-xs font-medium text-link">
                    {t("summary.cards.withAssistantMeta")}
                  </span>
                </Link>
                <Link
                  href="/leads"
                  className="grid gap-1 rounded-lg px-2 py-2 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {t("summary.cards.newLeads")}
                    </span>
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {formatNumber(data.newLeads, locale)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("home.metrics.newLeads.definition")}
                  </span>
                  <span className="text-xs font-medium text-link">{t("summary.viewLeads")}</span>
                </Link>
              </section>

              <section className="grid gap-1 p-4" aria-label={t("home.summary.pending")}>
                <h3 className="pb-1 text-xs font-semibold uppercase tracking-wide text-secondary-text">
                  {t("home.summary.pending")}
                </h3>
                <div className="grid gap-1 rounded-lg px-2 py-2">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {t("summary.cards.activeHandoffs")}
                    </span>
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {formatNumber(data.activeHandoffs, locale)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("home.metrics.activeHandoffs.definition")}
                  </span>
                  <span className="flex flex-wrap gap-3 text-xs font-medium">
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
                </div>
                <Link
                  href="/leads"
                  className="grid gap-1 rounded-lg px-2 py-2 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {t("summary.cards.pendingReservations")}
                    </span>
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {formatNumber(data.pendingReservations, locale)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {data.pendingReservations === 0
                      ? t("home.metrics.pendingReservations.empty")
                      : t("home.metrics.pendingReservations.definition")}
                  </span>
                  <span className="text-xs font-medium text-link">{t("summary.viewLeads")}</span>
                </Link>
                <div
                  data-slot="home-knowledge-card"
                  className="grid gap-2 rounded-lg px-2 py-2"
                >
                  <span className="text-sm font-medium text-foreground">
                    {t("summary.cards.knowledgeImprovement")}
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <span className="flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tabular-nums text-foreground">
                        {formatNumber(data.knowledgeGaps, locale)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("home.metrics.knowledgeGaps.label")}
                      </span>
                    </span>
                    <span className="flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tabular-nums text-foreground">
                        {formatNumber(data.knowledgeDrafts, locale)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("home.metrics.knowledgeDrafts.label")}
                      </span>
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {data.knowledgeGaps === 0 && data.knowledgeDrafts === 0
                      ? t("home.metrics.knowledgeImprovement.empty")
                      : t("home.metrics.knowledgeImprovement.definition")}
                  </span>
                  <Link
                    href="/knowledge"
                    className="text-xs font-medium text-link underline underline-offset-2"
                  >
                    {t("summary.viewKnowledge")}
                  </Link>
                </div>
              </section>

              <section className="grid gap-1 p-4" aria-label={t("home.summary.system")}>
                <h3 className="pb-1 text-xs font-semibold uppercase tracking-wide text-secondary-text">
                  {t("home.summary.system")}
                </h3>
                <div className="grid gap-1 rounded-lg px-2 py-2">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {t("summary.cards.failed")}
                    </span>
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {formatNumber(data.failedMessages, locale)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("home.metrics.failedMessages.definition")}
                  </span>
                </div>
                <p className="px-2 pt-1 text-xs text-muted-foreground">
                  <span>{t("summary.lastEvent")}</span>{" "}
                  {data.lastEventAt
                    ? formatDateTime(data.lastEventAt, tenantTimezone, locale)
                    : t("summary.noEvents")}
                </p>
              </section>
            </div>
          )}
        </DataState>
      </section>

      <HomeHealthCard />
      </div>

    </PageLayout>
  );
}
