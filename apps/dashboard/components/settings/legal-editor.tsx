"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PageLayout } from "@/components/acme/page";
import { LegalBody } from "@/components/legal-body";
import { SettingsLayout, type SettingsLayoutSection } from "./settings-layout";
import { SettingsTabsNav } from "./settings-tabs-nav";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { useUnsavedChangesGuard } from "@/components/unsaved-changes-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  analyzeLegalContent,
  LEGAL_DOC_LABEL_KEYS,
  LEGAL_DOC_SLUGS,
  LEGAL_LOCALES,
  LEGAL_SETTING_FIELDS,
  renderLegalTokens,
} from "@/lib/legal-format";
import type {
  LegalAnalysis,
  LegalContent,
  LegalDocSlug,
  LegalDocuments,
  LegalLocale,
  LegalSettingKey,
  LegalSettings,
  LegalStatus,
} from "@/lib/legal-format";
import type { ApiIssue } from "@/lib/types";

interface PlatformLegalResponse {
  platformRole: "admin" | "legal";
  content: LegalContent | null;
  status: LegalStatus;
  approvalMode: string | null;
  approvedAt: string | null;
  analysis: LegalAnalysis;
}

interface SaveLegalResponse {
  ok: true;
  content: LegalContent;
  status: "draft";
  analysis: LegalAnalysis;
  updatedAt: string;
}

interface ApproveLegalResponse {
  ok: true;
  status: "approved";
  approvalMode: string;
  approvedAt: string;
}

const EMPTY_SETTINGS: LegalSettings = {};

function normalizeDocuments(documents: LegalDocuments | undefined): LegalDocuments {
  const next: LegalDocuments = {};
  for (const slug of LEGAL_DOC_SLUGS) {
    const doc = documents?.[slug];
    if (!doc) continue;
    next[slug] = {
      ...(doc.es !== undefined && doc.es !== null ? { es: doc.es } : {}),
      ...(doc.en !== undefined && doc.en !== null ? { en: doc.en } : {}),
    };
  }
  return next;
}

function uniqueKeys(items: Array<{ key: string }>): string[] {
  return [...new Set(items.map((item) => item.key))];
}

function snapshotOf(settings: LegalSettings, documents: LegalDocuments): string {
  const orderedSettings = Object.fromEntries(
    Object.entries(settings).sort(([left], [right]) => left.localeCompare(right)),
  );
  const orderedDocuments = LEGAL_DOC_SLUGS.map((item) => ({
    slug: item,
    es: documents[item]?.es ?? null,
    en: documents[item]?.en ?? null,
  }));
  return JSON.stringify({ settings: orderedSettings, documents: orderedDocuments });
}

export function LegalEditor({ seedContent }: { seedContent: LegalContent }) {
  const { t } = useI18n();
  const { verifySessionBeforeWrite } = useSessionGuard();
  const initialSettings: LegalSettings = { ...EMPTY_SETTINGS, ...seedContent.settings };
  const initialDocuments = normalizeDocuments(seedContent.documents);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [platformRole, setPlatformRole] = useState<"admin" | "legal" | null>(null);
  const [status, setStatus] = useState<LegalStatus>("draft");
  const [approvalMode, setApprovalMode] = useState<string | null>(null);
  const [settings, setSettings] = useState<LegalSettings>(initialSettings);
  const [documents, setDocuments] = useState<LegalDocuments>(initialDocuments);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshotOf(initialSettings, initialDocuments),
  );
  const savedContentRef = useRef({
    settings: initialSettings,
    documents: initialDocuments,
  });
  const [hasSavedContent, setHasSavedContent] = useState(false);
  const [slug, setSlug] = useState<LegalDocSlug>("privacy-policy");
  const [locale, setLocale] = useState<LegalLocale>("es");
  const [pending, setPending] = useState<"save" | "approve" | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    api<PlatformLegalResponse>("platform/legal")
      .then((data) => {
        if (cancelled) return;
        setPlatformRole(data.platformRole);
        setStatus(data.status);
        setApprovalMode(data.approvalMode);
        if (data.content) {
          const nextSettings = { ...EMPTY_SETTINGS, ...data.content.settings };
          const nextDocuments = normalizeDocuments(data.content.documents);
          setSettings(nextSettings);
          setDocuments(nextDocuments);
          savedContentRef.current = {
            settings: nextSettings,
            documents: nextDocuments,
          };
          setSavedSnapshot(snapshotOf(nextSettings, nextDocuments));
          setHasSavedContent(true);
        }
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        const statusCode =
          typeof cause === "object" && cause !== null && "status" in cause
            ? (cause as { status?: number }).status
            : undefined;
        if (statusCode === 403) {
          setForbidden(true);
        } else {
          setError(messageFromBody(cause, tRef.current("legal.editor.loadError")));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeBody = documents[slug]?.[locale] ?? "";
  const analysis = useMemo(
    () => analyzeLegalContent({ settings, documents }),
    [settings, documents],
  );
  const unresolvedKeys = useMemo(() => uniqueKeys(analysis.unresolved), [analysis]);
  const unknownKeys = useMemo(() => uniqueKeys(analysis.unknown), [analysis]);
  const dirty = snapshotOf(settings, documents) !== savedSnapshot;
  const canApprove = platformRole !== null && hasSavedContent && !dirty && pending === null;
  const approveConfirmLabel =
    platformRole === "admin"
      ? t("legal.editor.approveConfirmAdmin")
      : t("legal.editor.approveConfirmLegal");

  function updateSetting(key: LegalSettingKey, value: string) {
    if (pending !== null) return;
    setSettings((prev) => ({ ...prev, [key]: value }));
    setNotice(null);
  }

  function updateBody(value: string) {
    if (pending !== null) return;
    setDocuments((prev) => ({
      ...prev,
      [slug]: { ...(prev[slug] ?? {}), [locale]: value },
    }));
    setNotice(null);
  }

  function insertPlaceholder(key: LegalSettingKey) {
    if (!platformRole || pending !== null) return;
    const token = `{{legal.${key}}}`;
    const element = bodyRef.current;
    const start = element?.selectionStart ?? activeBody.length;
    const end = element?.selectionEnd ?? activeBody.length;
    const next = `${activeBody.slice(0, start)}${token}${activeBody.slice(end)}`;
    updateBody(next);
    requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const caret = start + token.length;
      element.setSelectionRange(caret, caret);
    });
  }

  function discardLocalChanges() {
    const saved = savedContentRef.current;
    setSettings(saved.settings);
    setDocuments(saved.documents);
    setSavedSnapshot(snapshotOf(saved.settings, saved.documents));
    setNotice(null);
    setError(null);
    setIssues([]);
  }

  async function save(): Promise<boolean> {
    if (pending !== null) return false;
    setPending("save");
    setNotice(null);
    setError(null);
    setIssues([]);
    try {
      if (!(await verifySessionBeforeWrite())) return false;
      const response = await api<SaveLegalResponse>("platform/legal", {
        method: "PUT",
        body: { settings, documents },
      });
      const nextSettings = { ...EMPTY_SETTINGS, ...response.content.settings };
      const nextDocuments = normalizeDocuments(response.content.documents);
      setSettings(nextSettings);
      setDocuments(nextDocuments);
      savedContentRef.current = {
        settings: nextSettings,
        documents: nextDocuments,
      };
      setSavedSnapshot(snapshotOf(nextSettings, nextDocuments));
      setHasSavedContent(true);
      setStatus("draft");
      setApprovalMode(null);
      setNotice(t("legal.editor.saveSuccess"));
      return true;
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, t("legal.editor.saveError")));
      return false;
    } finally {
      setPending(null);
    }
  }

  async function approve() {
    if (!canApprove) return;
    setPending("approve");
    setNotice(null);
    setError(null);
    setIssues([]);
    try {
      if (!(await verifySessionBeforeWrite())) return;
      const response = await api<ApproveLegalResponse>("platform/legal/approve", {
        method: "POST",
        body: {},
      });
      setStatus("approved");
      setApprovalMode(response.approvalMode);
      setNotice(
        response.approvalMode === "self_approved"
          ? t("legal.editor.approvedSelf")
          : t("legal.editor.approvedLegal"),
      );
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setError(messageFromBody(cause, t("legal.editor.approveError")));
    } finally {
      setPending(null);
    }
  }

  useUnsavedChangesGuard(
    dirty,
    discardLocalChanges,
    () => save(),
  );

  const settingsSubNav = <SettingsTabsNav />;

  if (loading) {
    return (
      <PageLayout
        title={t("legal.editor.title")}
        description={t("legal.editor.pageDescription")}
        subNav={settingsSubNav}
      >
        <p role="status" className="text-sm text-muted-foreground">
          {t("legal.editor.loading")}
        </p>
      </PageLayout>
    );
  }

  if (forbidden) {
    return (
      <PageLayout
        title={t("legal.editor.title")}
        description={t("legal.editor.pageDescription")}
        subNav={settingsSubNav}
      >
        <Alert variant="destructive">
          <AlertDescription>{t("legal.editor.forbidden")}</AlertDescription>
        </Alert>
      </PageLayout>
    );
  }

  if (error && !platformRole) {
    return (
      <PageLayout
        title={t("legal.editor.title")}
        description={t("legal.editor.pageDescription")}
        subNav={settingsSubNav}
      >
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </PageLayout>
    );
  }

  const feedback = (
    <>
      <Alert variant="info">
        <AlertTitle>{t("legal.editor.controlTitle")}</AlertTitle>
        <AlertDescription>{t("legal.editor.controlText")}</AlertDescription>
      </Alert>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {issues.length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription>
            <ul className="grid list-disc gap-1 pl-4">
              {issues.map((issue) => (
                <li key={`${issue.path}:${issue.message}`}>
                  {issue.path}: {issue.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert variant="success">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {dirty ? (
        <Alert variant="warning">
          <AlertDescription>{t("legal.editor.unsaved")}</AlertDescription>
        </Alert>
      ) : !hasSavedContent ? (
        <Alert variant="warning">
          <AlertDescription>{t("legal.editor.uninitialized")}</AlertDescription>
        </Alert>
      ) : null}

      {unknownKeys.length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t("legal.editor.unknownPlaceholders", {
              keys: unknownKeys.map((key) => `legal.${key}`).join(", "),
            })}
          </AlertDescription>
        </Alert>
      ) : null}

      {analysis.missingDocuments.length > 0 ? (
        <Alert variant="warning">
          <AlertDescription>
            {t("legal.editor.missingDocuments", {
              docs: analysis.missingDocuments
                .map((item) => t(LEGAL_DOC_LABEL_KEYS[item]))
                .join(", "),
            })}
          </AlertDescription>
        </Alert>
      ) : null}

      {unresolvedKeys.length > 0 ? (
        <Alert variant="warning">
          <AlertDescription>
            {t("legal.editor.unresolvedPlaceholders", {
              keys: unresolvedKeys.join(", "),
            })}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );

  const sections: SettingsLayoutSection[] = [
    {
      id: "legal-data",
      label: t("legal.editor.dataTitle"),
      content: (
        <div className="grid gap-4 md:grid-cols-2">
          {LEGAL_SETTING_FIELDS.map((field) => (
            <FormField
              key={field.key}
              label={t(field.labelKey)}
              className={field.type === "textarea" ? "md:col-span-2" : undefined}
            >
              {field.type === "textarea" ? (
                <Textarea
                  value={settings[field.key] ?? ""}
                  disabled={pending !== null}
                  onChange={(event) => updateSetting(field.key, event.target.value)}
                />
              ) : (
                <Input
                  type={field.type === "date" ? "date" : "text"}
                  value={settings[field.key] ?? ""}
                  disabled={pending !== null}
                  onChange={(event) => updateSetting(field.key, event.target.value)}
                />
              )}
            </FormField>
          ))}
        </div>
      ),
    },
    {
      id: "legal-documents",
      label: t("legal.editor.docsTitle"),
      content: (
        <div className="grid gap-4">
          <Tabs
            value={slug}
            onValueChange={(value) => {
              setSlug(value as LegalDocSlug);
              setNotice(null);
            }}
          >
            <TabsList variant="underline" aria-label={t("legal.editor.docsTitle")}>
              {LEGAL_DOC_SLUGS.map((item) => (
                <TabsTrigger key={item} value={item} disabled={pending !== null}>
                  {t(LEGAL_DOC_LABEL_KEYS[item])}
                </TabsTrigger>
              ))}
            </TabsList>
            {LEGAL_DOC_SLUGS.map((docSlug) => (
              <TabsContent key={docSlug} value={docSlug} className="grid gap-4">
                <Tabs
                  value={locale}
                  onValueChange={(value) => setLocale(value as LegalLocale)}
                >
                  <TabsList
                    variant="segmented"
                    aria-label={t("legal.editor.localeLabel")}
                  >
                    {LEGAL_LOCALES.map((item) => (
                      <TabsTrigger key={item} value={item} disabled={pending !== null}>
                        {item === "es"
                          ? t("legal.editor.localeEs")
                          : t("legal.editor.localeEn")}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {LEGAL_LOCALES.map((docLocale) => {
                    const body = documents[docSlug]?.[docLocale] ?? "";
                    return (
                      <TabsContent
                        key={docLocale}
                        value={docLocale}
                        className="grid gap-4"
                      >
                        <FormField
                          label={t("legal.editor.markdownLabel", {
                            doc: t(LEGAL_DOC_LABEL_KEYS[docSlug]),
                            locale: docLocale.toUpperCase(),
                          })}
                          hint={
                            body.trim().length === 0
                              ? t("legal.editor.emptyBody")
                              : undefined
                          }
                        >
                          <Textarea
                            ref={bodyRef}
                            className="min-h-72"
                            value={body}
                            spellCheck={false}
                            disabled={pending !== null}
                            onChange={(event) => updateBody(event.target.value)}
                          />
                        </FormField>
                      </TabsContent>
                    );
                  })}
                </Tabs>
              </TabsContent>
            ))}
          </Tabs>

          <div className="grid gap-2">
            <span className="text-sm font-medium">
              {t("legal.editor.insertPlaceholder")}
            </span>
            <div className="flex flex-wrap gap-2">
              {LEGAL_SETTING_FIELDS.map((field) => (
                <Button
                  key={field.key}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending !== null}
                  onClick={() => insertPlaceholder(field.key)}
                >
                  {`{{legal.${field.key}}}`}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-3">
            <h3 className="text-base font-semibold">{t("legal.editor.preview")}</h3>
            <div
              data-slot="legal-preview"
              className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4"
            >
              <h4 className="text-sm font-semibold">
                {locale === "es"
                  ? t("legal.spanishSection")
                  : t("legal.englishSection")}
              </h4>
              <LegalBody
                body={renderLegalTokens(activeBody, settings, locale)}
                variant="acme"
              />
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <SettingsLayout
        title={t("legal.editor.title")}
        description={t("legal.editor.pageDescription")}
        headerAside={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={status === "approved" ? "successSoft" : "warningSoft"} className="rounded-md">
              {status === "approved"
                ? approvalMode === "self_approved"
                  ? t("legal.editor.status.approvedSelf")
                  : t("legal.editor.status.approvedLegal")
                : t("legal.editor.status.draft")}
            </Badge>
            <Button
              type="button"
              size="sm"
              loading={pending === "save"}
              disabled={pending !== null}
              onClick={() => {
                void save();
              }}
            >
              {pending === "save" ? t("legal.editor.saving") : t("legal.editor.save")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!canApprove}
              title={
                dirty
                  ? t("legal.editor.saveBeforeApprove")
                  : !hasSavedContent
                    ? t("legal.editor.saveFirst")
                    : undefined
              }
              onClick={() => setApproveDialogOpen(true)}
            >
              {pending === "approve"
                ? t("legal.editor.approving")
                : t("legal.editor.approve")}
            </Button>
          </div>
        }
        sections={sections}
        feedback={feedback}
        navLabel={t("legal.editor.sectionsLabel")}
        scrollKey={`${slug}-${locale}`}
      />

      <AlertDialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("legal.editor.approveDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{approveConfirmLabel}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending !== null}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pending !== null}
              onClick={() => {
                void approve();
              }}
            >
              {pending === "approve"
                ? t("legal.editor.approving")
                : t("legal.editor.approve")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
