"use client";

import { useCallback, useMemo, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { useUnsavedChanges, useUnsavedChangesGuard } from "@/components/unsaved-changes-provider";
import type { MessageKey, Translator } from "@/lib/i18n";
import type { ApiIssue, KnowledgeItem } from "@/lib/types";

interface PairDraft {
  pairId: string | null;
  category: string;
  esId: string | null;
  esQuestion: string;
  esAnswer: string;
  esUpdatedAt: string | null;
  enId: string | null;
  enQuestion: string;
  enAnswer: string;
  enUpdatedAt: string | null;
}

const EMPTY_PAIR: PairDraft = {
  pairId: null,
  category: "",
  esId: null,
  esQuestion: "",
  esAnswer: "",
  esUpdatedAt: null,
  enId: null,
  enQuestion: "",
  enAnswer: "",
  enUpdatedAt: null,
};

function statusOf(item: KnowledgeItem | undefined, t: Translator): string {
  if (!item) return t("knowledge.pair.missing");
  if (item.status === "published") return t("knowledge.status.published");
  if (item.status === "archived") return t("knowledge.status.archived");
  return t("knowledge.status.draft");
}

export function KnowledgePairEditor({
  items,
  onChanged,
}: {
  items: KnowledgeItem[] | null;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const { verifySessionBeforeWrite } = useSessionGuard();
  const { confirmDiscard } = useUnsavedChanges();
  const [draft, setDraft] = useState<PairDraft>(EMPTY_PAIR);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [filter, setFilter] = useState<"all" | "missing">("all");

  const pairs = useMemo(() => {
    const map = new Map<
      string,
      { pairId: string; es?: KnowledgeItem; en?: KnowledgeItem; category: string; any: KnowledgeItem }
    >();
    for (const item of items ?? []) {
      const key = item.pairId ?? item.id;
      const entry = map.get(key) ?? {
        pairId: key,
        category: item.category,
        any: item,
      };
      if (item.locale === "en") entry.en = item;
      else entry.es = item;
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [items]);

  const missingPairs = useMemo(
    () => pairs.filter((pair) => !pair.es || !pair.en),
    [pairs],
  );
  const visiblePairs = filter === "missing" ? missingPairs : pairs;

  const dirty =
    draft.esQuestion.trim() !== "" ||
    draft.esAnswer.trim() !== "" ||
    draft.enQuestion.trim() !== "" ||
    draft.enAnswer.trim() !== "";
  const discardPair = useCallback(() => setDraft(EMPTY_PAIR), []);
  useUnsavedChangesGuard(dirty, discardPair);

  function loadPair(pairId: string) {
    const pair = pairs.find((entry) => entry.pairId === pairId);
    if (!pair) return;
    const apply = () => {
      setError(null);
      setNotice(null);
      setIssues([]);
      setDraft({
        pairId: pair.pairId,
        category: pair.category,
        esId: pair.es?.id ?? null,
        esQuestion: pair.es?.question ?? "",
        esAnswer: pair.es?.answer ?? "",
        esUpdatedAt: pair.es?.updatedAt ?? null,
        enId: pair.en?.id ?? null,
        enQuestion: pair.en?.question ?? "",
        enAnswer: pair.en?.answer ?? "",
        enUpdatedAt: pair.en?.updatedAt ?? null,
      });
    };
    if (dirty) confirmDiscard(apply);
    else apply();
  }

  async function savePair(publish: boolean) {
    if (pending) return;
    const esTouched =
      draft.esQuestion.trim() !== "" || draft.esAnswer.trim() !== "";
    const enTouched =
      draft.enQuestion.trim() !== "" || draft.enAnswer.trim() !== "";
    const hasEs = draft.esQuestion.trim() !== "" && draft.esAnswer.trim() !== "";
    const hasEn = draft.enQuestion.trim() !== "" && draft.enAnswer.trim() !== "";
    if (!hasEs && !hasEn) {
      setError(t("knowledge.pair.needTranslation"));
      return;
    }
    if ((esTouched && !hasEs) || (enTouched && !hasEn)) {
      setError(t("knowledge.pair.incompleteTranslation"));
      return;
    }
    const working: PairDraft = { ...draft };
    setPending(true);
    setError(null);
    setNotice(null);
    setIssues([]);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      const status = publish ? "published" : "draft";
      const category = working.category.trim() || "general";

      if (hasEs) {
        const body: Record<string, unknown> = {
          locale: "es",
          category,
          question: working.esQuestion.trim(),
          answer: working.esAnswer.trim(),
          status,
        };
        if (working.esId) {
          if (working.esUpdatedAt) body.expectedUpdatedAt = working.esUpdatedAt;
          const patched = await api<{ updatedAt?: string }>(`knowledge/${working.esId}`, {
            method: "PATCH",
            body,
          });
          working.esUpdatedAt = patched.updatedAt ?? working.esUpdatedAt;
        } else {
          if (working.pairId) body.pairId = working.pairId;
          const created = await api<{ id: string; pairId: string }>("knowledge", {
            method: "POST",
            body,
          });
          working.esId = created.id;
          working.pairId = created.pairId;
          setDraft({ ...working });
        }
      }
      if (hasEn) {
        const body: Record<string, unknown> = {
          locale: "en",
          category,
          question: working.enQuestion.trim(),
          answer: working.enAnswer.trim(),
          status,
        };
        if (working.enId) {
          if (working.enUpdatedAt) body.expectedUpdatedAt = working.enUpdatedAt;
          const patched = await api<{ updatedAt?: string }>(`knowledge/${working.enId}`, {
            method: "PATCH",
            body,
          });
          working.enUpdatedAt = patched.updatedAt ?? working.enUpdatedAt;
        } else {
          if (working.pairId) body.pairId = working.pairId;
          const created = await api<{ id: string; pairId: string }>("knowledge", {
            method: "POST",
            body,
          });
          working.enId = created.id;
          working.pairId = created.pairId;
          setDraft({ ...working });
        }
      }
      working.category = category;
      setNotice(t("knowledge.pair.saved"));
      setDraft(working);
      onChanged();
    } catch (cause) {
      setDraft({ ...working });
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else if (cause instanceof ApiError && cause.status === 409) {
        setError(messageFromBody(cause, t("knowledge.conflict.changed")));
      } else {
        setError(messageFromBody(cause, t("knowledge.saveError")));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="stack" aria-label={t("knowledge.pair.title")}>
      <div className="row-between">
        <div>
          <h2 className="section-title flush">{t("knowledge.pair.title")}</h2>
          <p className="meta flush">{t("knowledge.pair.description")}</p>
        </div>
        <button
          type="button"
          className="btn-link"
          disabled={pending}
          onClick={() => confirmDiscard(() => setDraft(EMPTY_PAIR))}
        >
          {t("knowledge.pair.new")}
        </button>
      </div>
      {error ? <p role="alert" className="error-text">{error}</p> : null}
      {notice ? <p role="status" className="notice">{notice}</p> : null}
      {issues.length > 0 ? (
        <div role="alert" className="error-box">
          {issues.map((issue) => (
            <p className="flush" key={`${issue.path}:${issue.message}`}>
              {issue.path}: {issue.message}
            </p>
          ))}
        </div>
      ) : null}

      <div className="row-between">
        <p className="meta flush">
          {items === null
            ? t("common.loading")
            : t("knowledge.pair.summary", {
                pairs: pairs.length,
                missing: missingPairs.length,
              })}
        </p>
        {items !== null ? (
          <div
            className="row row-tight"
            role="group"
            aria-label={t("knowledge.pair.filterLabel")}
          >
            <button
              type="button"
              className={`btn ${filter === "all" ? "btn-primary" : "btn-secondary"}`}
              aria-pressed={filter === "all"}
              disabled={pending}
              onClick={() => setFilter("all")}
            >
              {t("knowledge.pair.filter.all")}
            </button>
            <button
              type="button"
              className={`btn ${filter === "missing" ? "btn-primary" : "btn-secondary"}`}
              aria-pressed={filter === "missing"}
              disabled={pending}
              onClick={() => setFilter("missing")}
            >
              {t("knowledge.pair.filter.missing")}
            </button>
          </div>
        ) : null}
      </div>

      {items !== null && visiblePairs.length === 0 ? (
        <p className="muted flush">
          {pairs.length === 0
            ? t("knowledge.pair.emptyAll")
            : t("knowledge.pair.emptyMissing")}
        </p>
      ) : null}

      <ul className="knowledge-pair-list" aria-label={t("knowledge.pair.listAria")}>
        {visiblePairs.map((pair) => (
          <li className="knowledge-pair-card" key={pair.pairId}>
            <div className="row-between">
              <strong>{pair.es?.question ?? pair.en?.question ?? pair.category}</strong>
              <span className="row row-tight">
                <span className={`badge ${pair.es ? `badge-${pair.es.status}` : "badge badge-draft"}`}>
                  ES · {statusOf(pair.es, t)}
                </span>
                <span className={`badge ${pair.en ? `badge-${pair.en.status}` : "badge badge-draft"}`}>
                  EN · {statusOf(pair.en, t)}
                </span>
              </span>
            </div>
            {!pair.es || !pair.en ? (
              <p className="meta flush">{t("knowledge.pair.missingTranslation")}</p>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={pending}
              onClick={() => loadPair(pair.pairId)}
            >
              {t("knowledge.pair.edit")}
            </button>
          </li>
        ))}
      </ul>

      <form className="stack" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <label className="label" htmlFor="pair-category">
            {t("knowledge.pair.category")}
          </label>
          <input
            id="pair-category"
            className="input"
            value={draft.category}
            disabled={pending}
            onChange={(event) => setDraft({ ...draft, category: event.target.value })}
          />
        </div>
        <div className="field-row">
          <div className="stack">
            <h3 className="context-title">{t("config.locale.es")}</h3>
            <label className="label" htmlFor="pair-es-question">
              {t("knowledge.pair.questionEs")}
            </label>
            <input
              id="pair-es-question"
              className="input"
              value={draft.esQuestion}
              disabled={pending}
              onChange={(event) => setDraft({ ...draft, esQuestion: event.target.value })}
            />
            <label className="label" htmlFor="pair-es-answer">
              {t("knowledge.pair.answerEs")}
            </label>
            <textarea
              id="pair-es-answer"
              className="textarea"
              value={draft.esAnswer}
              disabled={pending}
              onChange={(event) => setDraft({ ...draft, esAnswer: event.target.value })}
            />
          </div>
          <div className="stack">
            <h3 className="context-title">{t("config.locale.en")}</h3>
            <label className="label" htmlFor="pair-en-question">
              {t("knowledge.pair.questionEn")}
            </label>
            <input
              id="pair-en-question"
              className="input"
              value={draft.enQuestion}
              disabled={pending}
              onChange={(event) => setDraft({ ...draft, enQuestion: event.target.value })}
            />
            <label className="label" htmlFor="pair-en-answer">
              {t("knowledge.pair.answerEn")}
            </label>
            <textarea
              id="pair-en-answer"
              className="textarea"
              value={draft.enAnswer}
              disabled={pending}
              onChange={(event) => setDraft({ ...draft, enAnswer: event.target.value })}
            />
          </div>
        </div>
        <div className="row action-row">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={pending}
            onClick={() => void savePair(false)}
          >
            {t("knowledge.pair.saveDraft")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() => void savePair(true)}
          >
            {t("knowledge.pair.publish")}
          </button>
          {draft.pairId ? (
            <button
              type="button"
              className="btn-link"
              disabled={pending}
              onClick={() => setDraft(EMPTY_PAIR)}
            >
              {t("knowledge.form.cancel")}
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
