"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useCallback, useEffect, useState } from "react";
import { useTenantTimezone } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { ErrorState, InlineNotice, LoadingState } from "@/components/ui";
import { ApiError, api, messageFromBody } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { Summary } from "@/lib/types";
import { HealthSummaryCard } from "./health-summary-card";
import { OnboardingBanner } from "./onboarding-banner";

export function SummaryTab() {
  const { locale, t } = useI18n();
  const tenantTimezone = useTenantTimezone();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback((announce = false) => {
    api<Summary>("dashboard/summary")
      .then((data) => {
        setSummary(data);
        setError(null);
        if (announce) setNotice(t("summary.updated"));
      })
      .catch((cause: unknown) => {
        setNotice(null);
        const fallback = t("summary.loadError");
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  function refresh() {
    setLoading(true);
    setError(null);
    setNotice(null);
    load(true);
  }

  if (error && !summary) {
    return (
      <div className="stack">
        <ErrorState message={error} onRetry={refresh} />
      </div>
    );
  }

  if (!summary) {
    return (
      <LoadingState
        label={loading ? t("summary.loading") : t("summary.empty")}
        variant="block"
      />
    );
  }

  return (
    <div className="stack">
      <div className="row-between">
        <p className="muted flush">
          {t("summary.intro")}
        </p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={refresh}
          disabled={loading}
        >
          {loading ? t("common.refreshing") : t("common.refresh")}
        </button>
      </div>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {notice ? <InlineNotice tone="success">{notice}</InlineNotice> : null}

      <div className="summary-grid">
        <Link href="/inbox" className="summary-card">
          <span className="summary-label">{t("summary.cards.openConversations")}</span>
          <span className="summary-value">{formatNumber(summary.openConversations, locale)}</span>
          <span className="meta">{t("summary.viewInbox")}</span>
        </Link>

        <Link href="/inbox?owner=automated" className="summary-card">
          <span className="summary-label">{t("summary.cards.withAssistant")}</span>
          <span className="summary-value">{formatNumber(summary.automatedConversations, locale)}</span>
          <span className="meta">{t("summary.cards.withAssistantMeta")}</span>
        </Link>

        <div className="summary-card summary-card-static">
          <span className="summary-label">{t("summary.cards.activeHandoffs")}</span>
          <span className="summary-value">{formatNumber(summary.activeHandoffs, locale)}</span>
          <span className="summary-actions">
            <Link href="/inbox?owner=handoff_requested">{t("summary.cards.needsAttention")}</Link>
            <Link href="/inbox?owner=human_owned">{t("summary.cards.withMe")}</Link>
          </span>
        </div>

        <Link href="/leads" className="summary-card">
          <span className="summary-label">{t("summary.cards.newLeads")}</span>
          <span className="summary-value">{formatNumber(summary.newLeads, locale)}</span>
          <span className="meta">{t("summary.viewLeads")}</span>
        </Link>

        <div className="summary-card summary-card-static">
          <span className="summary-label">{t("summary.cards.failed")}</span>
          <span className="summary-value">{formatNumber(summary.failedMessages, locale)}</span>
          <span className="meta">{t("summary.cards.failedMeta")}</span>
        </div>
      </div>

      <p className="meta flush">
        <span>{t("summary.lastEvent")}</span>{" "}
        {summary.lastEventAt
          ? formatDateTime(summary.lastEventAt, tenantTimezone, locale)
          : t("summary.noEvents")}
      </p>

      <OnboardingBanner />

      <HealthSummaryCard />
    </div>
  );
}
