"use client";

import { useCallback, useMemo, useState } from "react";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
    <section className="grid min-w-0 gap-4" aria-label={t("knowledge.pair.title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="text-base font-semibold">{t("knowledge.pair.title")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("knowledge.pair.description")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => confirmDiscard(() => setDraft(EMPTY_PAIR))}
        >
          {t("knowledge.pair.new")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <Alert variant="success">
          <AlertDescription className="text-foreground">{notice}</AlertDescription>
        </Alert>
      ) : null}
      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription>
            <ul className="grid list-disc gap-1 pl-4">
              {issues.map((issue, index) => (
                <li key={`${issue.path}:${issue.message}:${index}`}>
                  {issue.path}: {issue.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {items === null
            ? t("common.loading")
            : t("knowledge.pair.summary", {
                pairs: pairs.length,
                missing: missingPairs.length,
              })}
        </p>
        {items !== null ? (
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t("knowledge.pair.filterLabel")}
          >
            <Button
              type="button"
              size="sm"
              variant={filter === "all" ? "default" : "secondary"}
              aria-pressed={filter === "all"}
              disabled={pending}
              onClick={() => setFilter("all")}
            >
              {t("knowledge.pair.filter.all")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filter === "missing" ? "default" : "secondary"}
              aria-pressed={filter === "missing"}
              disabled={pending}
              onClick={() => setFilter("missing")}
            >
              {t("knowledge.pair.filter.missing")}
            </Button>
          </div>
        ) : null}
      </div>

      {items !== null && visiblePairs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {pairs.length === 0
            ? t("knowledge.pair.emptyAll")
            : t("knowledge.pair.emptyMissing")}
        </p>
      ) : null}

      <ul
        className="grid gap-2"
        aria-label={t("knowledge.pair.listAria")}
      >
        {visiblePairs.map((pair) => (
          <li
            key={pair.pairId}
            className="grid gap-2 rounded-xl border border-border bg-background/60 p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <strong className="break-words text-sm">
                {pair.es?.question ?? pair.en?.question ?? pair.category}
              </strong>
              <span className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant={
                    pair.es?.status === "published"
                      ? "successSoft"
                      : pair.es?.status === "archived"
                        ? "secondarySoft"
                        : "warningSoft"
                  }
                  className="rounded-md"
                >
                  ES · {statusOf(pair.es, t)}
                </Badge>
                <Badge
                  variant={
                    pair.en?.status === "published"
                      ? "successSoft"
                      : pair.en?.status === "archived"
                        ? "secondarySoft"
                        : "warningSoft"
                  }
                  className="rounded-md"
                >
                  EN · {statusOf(pair.en, t)}
                </Badge>
              </span>
            </div>
            {!pair.es || !pair.en ? (
              <p className="text-xs text-muted-foreground">
                {t("knowledge.pair.missingTranslation")}
              </p>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-fit"
              disabled={pending}
              onClick={() => loadPair(pair.pairId)}
            >
              {t("knowledge.pair.edit")}
            </Button>
          </li>
        ))}
      </ul>

      <form
        className="grid min-w-0 gap-4 rounded-xl border border-border bg-background/60 p-4"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="pair-category">{t("knowledge.pair.category")}</Label>
          <Input
            id="pair-category"
            value={draft.category}
            disabled={pending}
            onChange={(event) => setDraft({ ...draft, category: event.target.value })}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-3">
            <h3 className="text-sm font-semibold">{t("config.locale.es")}</h3>
            <div className="grid gap-1.5">
              <Label htmlFor="pair-es-question">
                {t("knowledge.pair.questionEs")}
              </Label>
              <Input
                id="pair-es-question"
                value={draft.esQuestion}
                disabled={pending}
                onChange={(event) =>
                  setDraft({ ...draft, esQuestion: event.target.value })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pair-es-answer">
                {t("knowledge.pair.answerEs")}
              </Label>
              <Textarea
                id="pair-es-answer"
                value={draft.esAnswer}
                disabled={pending}
                onChange={(event) =>
                  setDraft({ ...draft, esAnswer: event.target.value })
                }
              />
            </div>
          </div>
          <div className="grid gap-3">
            <h3 className="text-sm font-semibold">{t("config.locale.en")}</h3>
            <div className="grid gap-1.5">
              <Label htmlFor="pair-en-question">
                {t("knowledge.pair.questionEn")}
              </Label>
              <Input
                id="pair-en-question"
                value={draft.enQuestion}
                disabled={pending}
                onChange={(event) =>
                  setDraft({ ...draft, enQuestion: event.target.value })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pair-en-answer">
                {t("knowledge.pair.answerEn")}
              </Label>
              <Textarea
                id="pair-en-answer"
                value={draft.enAnswer}
                disabled={pending}
                onChange={(event) =>
                  setDraft({ ...draft, enAnswer: event.target.value })
                }
              />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => void savePair(false)}
          >
            {t("knowledge.pair.saveDraft")}
          </Button>
          <Button
            type="button"
            disabled={pending}
            onClick={() => void savePair(true)}
          >
            {t("knowledge.pair.publish")}
          </Button>
          {draft.pairId ? (
            <Button
              type="button"
              variant="link"
              disabled={pending}
              onClick={() => setDraft(EMPTY_PAIR)}
            >
              {t("knowledge.form.cancel")}
            </Button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
