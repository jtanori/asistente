"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getVerticalPack } from "@ab/config";
import { PageCard, PageLayout } from "@/components/acme/page";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { OperationalStatusBadge } from "@/components/ui/status";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  EMPTY_CATALOG_FILTERS,
  filterCatalogItems,
  isCatalogFilterActive,
  type CatalogAvailabilityFilter,
  type CatalogFilters,
} from "@/lib/catalog-filters";
import {
  CATALOG_CSV_HEADERS,
  CATALOG_CSV_MAX_BYTES,
  CATALOG_CSV_TEMPLATE,
  type CatalogImportPolicy,
  type CatalogImportPreview,
} from "@/lib/catalog-import";
import { normalizeLoadedConfig, type TenantConfig } from "@/lib/config-model";
import type { ApiIssue, CatalogItem, SettingsResponse } from "@/lib/types";

interface CatalogFormState {
  name: string;
  description: string;
  category: string;
  price: string;
  currency: string;
  available: boolean;
  servicePeriod: string;
  dietaryTags: string;
  allergens: string;
  allergensReviewed: boolean;
  seasonalUntil: string;
}

function emptyForm(config: TenantConfig): CatalogFormState {
  const pack = getVerticalPack(config.business.verticalId);
  return {
    name: "",
    description: "",
    category: "",
    price: "",
    currency: config.business.currency ?? pack.defaultCurrency,
    available: true,
    servicePeriod: "",
    dietaryTags: "",
    allergens: "",
    allergensReviewed: false,
    seasonalUntil: "",
  };
}

function formFromItem(item: CatalogItem): CatalogFormState {
  return {
    name: item.name,
    description: item.description ?? "",
    category: item.category,
    price: item.price === null ? "" : String(item.price),
    currency: item.currency,
    available: item.available,
    servicePeriod: item.servicePeriod ?? "",
    dietaryTags: item.dietaryTags.join(", "),
    allergens: item.allergens.join(", "),
    allergensReviewed: item.allergensReviewed,
    seasonalUntil: item.seasonalUntil ?? "",
  };
}

function splitList(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

function formatPrice(
  price: number | null,
  currency: string,
  locale: "es" | "en",
  missingLabel: string,
): string {
  if (price === null) return missingLabel;
  try {
    return new Intl.NumberFormat(locale === "es" ? "es-MX" : "en-US", {
      style: "currency",
      currency,
    }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
}

export function CatalogScreen() {
  const { locale, t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const { user } = useAppShell();
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CatalogFormState | null>(null);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [filters, setFilters] = useState<CatalogFilters>({ ...EMPTY_CATALOG_FILTERS });
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTarget, setBulkTarget] = useState<boolean | null>(null);
  const [bulkPending, setBulkPending] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkReturnFocusId, setBulkReturnFocusId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importCsv, setImportCsv] = useState("");
  const [importPolicy, setImportPolicy] = useState<CatalogImportPolicy>("skip");
  const [importPreview, setImportPreview] = useState<CatalogImportPreview | null>(null);
  const [importIssues, setImportIssues] = useState<ApiIssue[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreviewPending, setImportPreviewPending] = useState(false);
  const [importCommitPending, setImportCommitPending] = useState(false);
  const [importFileReading, setImportFileReading] = useState(false);
  const [importPreviewSource, setImportPreviewSource] = useState<{
    csv: string;
    policy: CatalogImportPolicy;
  } | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const importCsvRef = useRef("");
  const importPolicyRef = useRef<CatalogImportPolicy>("skip");
  const importFileReadSeq = useRef(0);
  const formId = "catalog-item-form";

  const loadCatalog = useCallback(() => {
    let cancelled = false;
    Promise.all([
      api<SettingsResponse>("settings").catch(() => null),
      api<{ items: CatalogItem[] }>("catalog"),
    ])
      .then(([settingsData, catalogData]) => {
        if (cancelled) return;
        setConfig(
          normalizeLoadedConfig(
            settingsData?.draft ?? settingsData?.published ?? {},
            user?.tenantName ?? "",
          ),
        );
        setItems(catalogData.items);
        setSelectedIds((previous) =>
          previous.filter((id) => catalogData.items.some((item) => item.id === id)),
        );
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setLoadError(
          cause instanceof ApiError && cause.status >= 500
            ? tRef.current("catalog.loadError")
            : messageFromBody(cause, tRef.current("catalog.loadError")),
        );
        setItems(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.tenantName]);

  useEffect(() => loadCatalog(), [loadCatalog, refreshKey]);

  function refreshCatalog() {
    setLoading(true);
    setLoadError(null);
    setRefreshKey((value) => value + 1);
  }

  const pack = config ? getVerticalPack(config.business.verticalId) : null;
  const catalogLabel = pack
    ? pack.vocabulary.catalog[locale]
    : t("catalog.title");
  const itemLabel = pack
    ? pack.vocabulary.catalogItem[locale].toLowerCase()
    : t("catalog.itemFallback");

  function updateForm(patch: Partial<CatalogFormState>) {
    setForm((previous) => (previous ? { ...previous, ...patch } : previous));
    setFormError(null);
    setIssues([]);
    setNotice(null);
  }

  function openCreate() {
    if (!config) return;
    setEditingId(null);
    setForm(emptyForm(config));
    setFormError(null);
    setIssues([]);
    setNotice(null);
    setDeleteId(null);
    setFormOpen(true);
  }

  function openEdit(item: CatalogItem) {
    setEditingId(item.id);
    setForm(formFromItem(item));
    setFormError(null);
    setIssues([]);
    setNotice(null);
    setDeleteId(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm(null);
    setFormError(null);
    setIssues([]);
  }

  async function submitForm(event: React.FormEvent) {
    event.preventDefault();
    if (!form || pending) return;
    const priceText = form.price.trim();
    let price: number | null = null;
    if (priceText !== "") {
      const parsed = Number(priceText);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setFormError(t("catalog.error.price"));
        return;
      }
      price = parsed;
    }
    if (!form.name.trim() || !form.category.trim()) {
      setFormError(t("catalog.error.required"));
      return;
    }
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      category: form.category.trim(),
      price,
      currency: form.currency,
      available: form.available,
      servicePeriod: form.servicePeriod || null,
      dietaryTags: splitList(form.dietaryTags),
      allergens: splitList(form.allergens),
      allergensReviewed: form.allergensReviewed,
      seasonalUntil: form.seasonalUntil || null,
    };
    setPending(true);
    setFormError(null);
    setIssues([]);
    setNotice(null);
    try {
      if (editingId) {
        const response = await api<{ item: CatalogItem }>(
          `catalog/${editingId}`,
          { method: "PATCH", body: payload },
        );
        setItems((previous) =>
          previous
            ? previous.map((item) =>
                item.id === editingId ? response.item : item,
              )
            : previous,
        );
        setNotice(t("catalog.notice.updated"));
      } else {
        const response = await api<{ item: CatalogItem }>("catalog", {
          method: "POST",
          body: payload,
        });
        setItems((previous) => [...(previous ?? []), response.item]);
        setNotice(t("catalog.notice.created"));
      }
      closeForm();
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) setIssues(found);
      else setFormError(messageFromBody(cause, t("catalog.error.save")));
    } finally {
      setPending(false);
    }
  }

  async function deleteItem(id: string) {
    if (pendingDeleteId) return;
    setPendingDeleteId(id);
    setLoadError(null);
    setNotice(null);
    try {
      await api(`catalog/${id}`, { method: "DELETE" });
      setItems((previous) =>
        previous ? previous.filter((item) => item.id !== id) : previous,
      );
      setSelectedIds((previous) => previous.filter((selected) => selected !== id));
      setDeleteId(null);
      if (editingId === id) closeForm();
      setNotice(t("catalog.notice.deleted"));
    } catch (cause) {
      setLoadError(messageFromBody(cause, t("catalog.error.delete")));
    } finally {
      setPendingDeleteId(null);
    }
  }

  const categories = Array.from(
    new Set((items ?? []).map((item) => item.category)),
  ).sort((left, right) => left.localeCompare(right));
  const filteredItems = items ? filterCatalogItems(items, filters) : null;
  const filtersActive = isCatalogFilterActive(filters);
  const selectedItems = (items ?? []).filter((item) =>
    selectedIds.includes(item.id),
  );

  function resetCatalogFilters() {
    setFilters({ ...EMPTY_CATALOG_FILTERS });
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelectedIds((previous) =>
      checked
        ? Array.from(new Set([...previous, id]))
        : previous.filter((value) => value !== id),
    );
  }

  function selectVisibleCatalogItems() {
    if (!filteredItems) return;
    setSelectedIds((previous) =>
      Array.from(new Set([...previous, ...filteredItems.map((item) => item.id)])),
    );
  }

  function clearCatalogSelection() {
    setSelectedIds([]);
  }

  function openBulkConfirm(nextAvailable: boolean) {
    if (selectedItems.length === 0) return;
    setBulkError(null);
    setNotice(null);
    setBulkReturnFocusId(
      nextAvailable ? "catalog-bulk-available" : "catalog-bulk-unavailable",
    );
    setBulkTarget(nextAvailable);
  }

  async function confirmBulkAvailability() {
    const target = bulkTarget;
    if (target === null) return;
    const ids = selectedItems.map((item) => item.id);
    if (ids.length === 0) {
      setBulkTarget(null);
      return;
    }
    setBulkTarget(null);
    setBulkPending(true);
    setBulkError(null);
    setNotice(null);
    try {
      const response = await api<{
        ok: true;
        updatedIds: string[];
        items: CatalogItem[];
      }>("catalog/bulk-availability", {
        method: "PATCH",
        body: { ids, available: target },
      });
      const updatedById = new Map(
        response.items.map((item) => [item.id, item]),
      );
      setItems((previous) =>
        previous
          ? previous.map((item) => updatedById.get(item.id) ?? item)
          : previous,
      );
      setSelectedIds([]);
      setNotice(
        t(
          target
            ? "catalog.bulk.noticeAvailable"
            : "catalog.bulk.noticeUnavailable",
        ),
      );
    } catch {
      setBulkError(t("catalog.bulk.error"));
    } finally {
      setBulkPending(false);
    }
  }

  const importBusy =
    importFileReading || importPreviewPending || importCommitPending;
  const canCommitImport = Boolean(
    importPreview &&
      importPreviewSource &&
      importPreviewSource.csv === importCsv &&
      importPreviewSource.policy === importPolicy &&
      importPreview.ok &&
      importPreview.summary.valid > 0 &&
      importPreview.summary.invalid === 0,
  );

  function resetImportPanel() {
    importFileReadSeq.current += 1;
    importCsvRef.current = "";
    importPolicyRef.current = "skip";
    setImportCsv("");
    setImportPolicy("skip");
    setImportPreview(null);
    setImportPreviewSource(null);
    setImportFileReading(false);
    setImportIssues([]);
    setImportError(null);
    if (importFileRef.current) importFileRef.current.value = "";
  }

  function openImportPanel() {
    resetImportPanel();
    setNotice(null);
    setImportOpen(true);
  }

  function closeImportPanel() {
    setImportOpen(false);
    resetImportPanel();
  }

  function changeImportCsv(value: string) {
    importCsvRef.current = value;
    setImportCsv(value);
    setImportPreview(null);
    setImportPreviewSource(null);
    setImportIssues([]);
    setImportError(null);
  }

  function changeImportPolicy(value: CatalogImportPolicy) {
    importPolicyRef.current = value;
    setImportPolicy(value);
    setImportPreview(null);
    setImportPreviewSource(null);
    setImportIssues([]);
    setImportError(null);
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    if (file.size > CATALOG_CSV_MAX_BYTES) {
      changeImportCsv("");
      setImportError(t("catalog.import.error.tooLarge"));
      return;
    }
    const seq = ++importFileReadSeq.current;
    setImportFileReading(true);
    try {
      const text = await file.text();
      if (seq !== importFileReadSeq.current) return;
      changeImportCsv(text);
    } catch {
      if (seq !== importFileReadSeq.current) return;
      setImportError(t("catalog.import.error.preview"));
    } finally {
      if (seq === importFileReadSeq.current) setImportFileReading(false);
    }
  }

  function downloadCatalogTemplate() {
    const blob = new Blob([CATALOG_CSV_TEMPLATE], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "catalog-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function previewCatalogImport() {
    if (importBusy) return;
    if (!importCsv.trim()) {
      setImportPreview(null);
      setImportError(t("catalog.import.error.empty"));
      return;
    }
    const csvSnapshot = importCsv;
    const policySnapshot = importPolicy;
    setImportPreviewPending(true);
    setImportPreview(null);
    setImportPreviewSource(null);
    setImportError(null);
    setImportIssues([]);
    try {
      const response = await api<CatalogImportPreview>("catalog/import/preview", {
        method: "POST",
        body: { csv: csvSnapshot, duplicatePolicy: policySnapshot },
      });
      if (
        importCsvRef.current !== csvSnapshot ||
        importPolicyRef.current !== policySnapshot
      ) {
        return;
      }
      setImportPreview(response);
      setImportPreviewSource({ csv: csvSnapshot, policy: policySnapshot });
    } catch (cause) {
      if (
        importCsvRef.current !== csvSnapshot ||
        importPolicyRef.current !== policySnapshot
      ) {
        return;
      }
      setImportIssues(issuesFromBody(cause));
      setImportError(t("catalog.import.error.preview"));
    } finally {
      setImportPreviewPending(false);
    }
  }

  async function commitCatalogImport() {
    if (importBusy || !canCommitImport || !importPreview || !importPreviewSource) {
      return;
    }
    setImportCommitPending(true);
    setImportError(null);
    setImportIssues([]);
    try {
      const response = await api<{
        ok: true;
        summary: { created: number; updated: number; skipped: number };
        items: CatalogItem[];
      }>("catalog/import/commit", {
        method: "POST",
        body: {
          csv: importPreviewSource.csv,
          duplicatePolicy: importPreviewSource.policy,
          defaultCurrency: importPreview.defaultCurrency,
        },
      });
      setNotice(
        t("catalog.import.notice", {
          created: response.summary.created,
          updated: response.summary.updated,
          skipped: response.summary.skipped,
        }),
      );
      setImportOpen(false);
      resetImportPanel();
      refreshCatalog();
    } catch (cause) {
      setImportIssues(issuesFromBody(cause));
      setImportError(t("catalog.import.error.commit"));
    } finally {
      setImportCommitPending(false);
    }
  }

  const servicePeriodOptions: Array<{ value: string; label: string }> = [
    { value: "", label: "—" },
    { value: "all_day", label: t("catalog.servicePeriod.allDay") },
    ...(pack?.hoursBlocks ?? []).map((block) => ({
      value: block.key,
      label: block.label[locale],
    })),
  ];
  if (
    form?.servicePeriod &&
    !servicePeriodOptions.some((option) => option.value === form.servicePeriod)
  ) {
    servicePeriodOptions.push({
      value: form.servicePeriod,
      label: form.servicePeriod,
    });
  }

  return (
    <PageLayout
      title={catalogLabel}
      description={t("catalog.description")}
      actions={
        config ? (
          <>
            <div
              className="flex items-center gap-1 rounded-md border border-border bg-card p-0.5"
              role="tablist"
              aria-label={t("catalog.viewsAria")}
            >
              {(
                [
                  { id: "grid", label: t("catalog.view.grid") },
                  { id: "list", label: t("catalog.view.list") },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={
                      active
                        ? "inline-flex items-center rounded bg-brand-soft px-2.5 py-1 text-xs font-medium text-foreground"
                        : "inline-flex items-center rounded px-2.5 py-1 text-xs font-medium text-secondary-text hover:bg-hover hover:text-foreground"
                    }
                    onClick={() => setViewMode(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshCatalog}
              loading={loading && Boolean(items)}
              disabled={(loading && !items) || importBusy}
            >
              {t("catalog.refresh")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openImportPanel}
              disabled={importBusy}
            >
              {t("catalog.import.button")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={openCreate}
              disabled={importBusy}
            >
              {t("catalog.add", { item: itemLabel })}
            </Button>
          </>
        ) : undefined
      }
    >
      {notice ? (
        <Alert variant="success">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}
      {loadError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshCatalog}
            >
              {t("common.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {importOpen ? (
        <PageCard data-slot="catalog-import">
          <div className="grid gap-4">
            <div className="grid gap-1">
              <h2 className="text-base font-semibold">
                {t("catalog.import.title")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("catalog.import.description")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importBusy}
                onClick={downloadCatalogTemplate}
              >
                {t("catalog.import.template")}
              </Button>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="catalog-import-file">
                {t("catalog.import.fileLabel")}
              </Label>
              <Input
                ref={importFileRef}
                id="catalog-import-file"
                type="file"
                accept=".csv,text/csv"
                disabled={importBusy}
                onChange={handleImportFile}
              />
              <p className="text-xs text-muted-foreground">
                {t("catalog.import.fileHelp")}
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="catalog-import-csv">
                {t("catalog.import.csvLabel")}
              </Label>
              <Textarea
                id="catalog-import-csv"
                value={importCsv}
                rows={6}
                placeholder={CATALOG_CSV_HEADERS.join(",")}
                disabled={importBusy}
                className="font-mono text-xs"
                onChange={(event) => changeImportCsv(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5 sm:max-w-xs">
              <Label htmlFor="catalog-import-policy">
                {t("catalog.import.policyLabel")}
              </Label>
              <SelectField
                id="catalog-import-policy"
                value={importPolicy}
                disabled={importBusy}
                options={[
                  { value: "skip", label: t("catalog.import.policy.skip") },
                  { value: "append", label: t("catalog.import.policy.append") },
                  { value: "merge", label: t("catalog.import.policy.merge") },
                ]}
                onValueChange={(value) =>
                  changeImportPolicy(value as CatalogImportPolicy)
                }
              />
              <p className="text-xs text-muted-foreground">
                {t("catalog.import.policyHelp")}
              </p>
            </div>
            {importError ? (
              <Alert variant="destructive">
                <AlertDescription className="grid gap-1">
                  <span>{importError}</span>
                  {importIssues.length > 0 ? (
                    <ul className="grid list-disc gap-0.5 pl-4 text-xs">
                      {importIssues.map((issue, index) => (
                        <li key={`${issue.path}:${issue.message}:${index}`}>
                          {issue.path}: {issue.message}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </AlertDescription>
              </Alert>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                loading={importPreviewPending}
                disabled={importBusy || !importCsv.trim()}
                onClick={() => void previewCatalogImport()}
              >
                {importPreviewPending
                  ? t("catalog.import.previewing")
                  : t("catalog.import.preview")}
              </Button>
              <Button
                type="button"
                loading={importCommitPending}
                disabled={!canCommitImport || importBusy}
                onClick={() => void commitCatalogImport()}
              >
                {importCommitPending
                  ? t("catalog.import.confirming")
                  : t("catalog.import.confirm")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={importBusy}
                onClick={closeImportPanel}
              >
                {t("catalog.import.cancel")}
              </Button>
            </div>
            {importPreview ? (
              <div data-slot="catalog-import-preview" className="grid gap-2">
                <p className="text-sm font-medium" aria-live="polite">
                  {t("catalog.import.summary", {
                    total: importPreview.summary.total,
                    valid: importPreview.summary.valid,
                    invalid: importPreview.summary.invalid,
                    duplicates: importPreview.summary.duplicates,
                  })}
                </p>
                {!importPreview.ok || importPreview.summary.invalid > 0 ? (
                  <p className="text-xs text-destructive">
                    {t("catalog.import.noValid")}
                  </p>
                ) : null}
                {importPreview.summary.total === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("catalog.import.noRows")}
                  </p>
                ) : null}
                {importPreview.rows.length > 0 ? (
                  <ul
                    className="grid gap-2"
                    aria-label={t("catalog.import.previewAria")}
                  >
                    {importPreview.rows.map((row) => {
                      const invalid = row.issues.length > 0;
                      const statusLabel = invalid
                        ? t("catalog.import.rowInvalid")
                        : row.duplicate
                          ? t("catalog.import.rowDuplicate")
                          : t("catalog.import.rowValid");
                      const variant = invalid
                        ? ("destructiveSoft" as const)
                        : row.duplicate
                          ? ("warningSoft" as const)
                          : ("successSoft" as const);
                      return (
                        <li
                          key={row.line}
                          className="grid gap-1 rounded-lg border border-border bg-background/60 p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">
                              {t("catalog.import.rowLine", { line: row.line })}
                            </span>
                            <Badge variant={variant} className="rounded-md">
                              {statusLabel}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap gap-2 text-sm">
                            <span className="font-medium">
                              {row.data?.name ?? "—"}
                            </span>
                            {row.data?.category ? (
                              <span className="text-muted-foreground">
                                · {row.data.category}
                              </span>
                            ) : null}
                            {row.data?.price !== null &&
                            row.data?.price !== undefined ? (
                              <span className="text-muted-foreground">
                                ·{" "}
                                {formatPrice(
                                  row.data.price,
                                  row.data.currency ?? "MXN",
                                  locale,
                                  t("catalog.priceMissing"),
                                )}
                              </span>
                            ) : null}
                          </div>
                          {row.data ? (
                            <p className="text-xs text-muted-foreground">
                              {t("catalog.import.previewAvailability", {
                                value:
                                  row.data.available === false
                                    ? t("catalog.availability.unavailable")
                                    : t("catalog.availability.available"),
                              })}
                              {" · "}
                              {t("catalog.import.previewAllergens", {
                                value:
                                  row.data.allergens && row.data.allergens.length > 0
                                    ? row.data.allergens.join(", ")
                                    : t("catalog.allergens.unknown"),
                              })}
                            </p>
                          ) : null}
                          {row.duplicate ? (
                            <p className="text-xs text-muted-foreground">
                              {row.duplicate.kind === "existing"
                                ? t("catalog.import.duplicateExisting")
                                : t("catalog.import.duplicateFile", {
                                    line: row.duplicate.line ?? "—",
                                  })}
                            </p>
                          ) : null}
                          {invalid ? (
                            <ul className="grid list-disc gap-0.5 pl-4 text-xs text-destructive">
                              {row.issues.map((issue, index) => (
                                <li key={`${issue.path}:${issue.message}:${index}`}>
                                  {issue.path}: {issue.message}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        </PageCard>
      ) : null}

      {formOpen && form && config ? (
        <PageCard data-slot="catalog-form-card">
          <form className="grid gap-4" onSubmit={submitForm} id={formId} noValidate>
            <h2 className="text-base font-semibold">
              {editingId
                ? t("catalog.form.editTitle", { item: itemLabel })
                : t("catalog.form.newTitle", { item: itemLabel })}
            </h2>
            {formError ? (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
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

            <div className="grid gap-4 md:grid-cols-2">
              <FormField label={t("catalog.field.name")} required>
                <Input
                  value={form.name}
                  disabled={pending}
                  onChange={(event) => updateForm({ name: event.target.value })}
                />
              </FormField>
              <FormField label={t("catalog.field.category")} required>
                <Input
                  value={form.category}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ category: event.target.value })
                  }
                />
              </FormField>
              <FormField label={t("catalog.field.price")}>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.price}
                  disabled={pending}
                  onChange={(event) => updateForm({ price: event.target.value })}
                />
              </FormField>
              <FormField label={t("catalog.field.currency")}>
                <SelectField
                  value={form.currency}
                  disabled={pending}
                  options={(pack?.currencies ?? []).map((currency) => ({
                    value: currency,
                    label: currency,
                  }))}
                  onValueChange={(value) => updateForm({ currency: value })}
                />
              </FormField>
              <FormField label={t("catalog.field.servicePeriod")}>
                <SelectField
                  value={form.servicePeriod}
                  disabled={pending}
                  options={servicePeriodOptions}
                  onValueChange={(value) => updateForm({ servicePeriod: value })}
                />
              </FormField>
              <FormField label={t("catalog.field.seasonalUntil")}>
                <Input
                  type="date"
                  value={form.seasonalUntil}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ seasonalUntil: event.target.value })
                  }
                />
              </FormField>
              <FormField
                label={t("catalog.field.description")}
                className="md:col-span-2"
              >
                <Textarea
                  value={form.description}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ description: event.target.value })
                  }
                />
              </FormField>
              <FormField label={t("catalog.field.dietaryTags")}>
                <Input
                  value={form.dietaryTags}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ dietaryTags: event.target.value })
                  }
                />
              </FormField>
              <FormField label={t("catalog.field.allergens")}>
                <Input
                  value={form.allergens}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ allergens: event.target.value })
                  }
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={form.available}
                  disabled={pending}
                  onCheckedChange={(value) =>
                    updateForm({ available: value === true })
                  }
                />
                <span>{t("catalog.field.available")}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={form.allergensReviewed}
                  disabled={pending}
                  onCheckedChange={(value) =>
                    updateForm({ allergensReviewed: value === true })
                  }
                />
                <span>{t("catalog.field.allergensReviewed")}</span>
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("catalog.form.allergenNote")}
            </p>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={pending} disabled={pending}>
                {pending ? t("catalog.saving") : t("catalog.save")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={closeForm}
              >
                {t("catalog.cancel")}
              </Button>
            </div>
          </form>
        </PageCard>
      ) : null}

      {items && items.length > 0 ? (
        <>
          <div
            role="group"
            aria-label={t("catalog.filters.aria")}
            className="grid gap-3 rounded-xl border border-border bg-background/60 p-3"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="catalog-filter-query">
                {t("catalog.filters.searchLabel")}
              </Label>
              <Input
                id="catalog-filter-query"
                type="search"
                value={filters.query}
                placeholder={t("catalog.filters.searchPlaceholder")}
                onChange={(event) =>
                  setFilters((previous) => ({
                    ...previous,
                    query: event.target.value,
                  }))
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="catalog-filter-category">
                  {t("catalog.filters.categoryLabel")}
                </Label>
                <SelectField
                  id="catalog-filter-category"
                  value={filters.category}
                  options={[
                    { value: "all", label: t("catalog.filters.allCategories") },
                    ...categories.map((category) => ({
                      value: category,
                      label: category,
                    })),
                  ]}
                  onValueChange={(value) =>
                    setFilters((previous) => ({
                      ...previous,
                      category: value,
                    }))
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="catalog-filter-availability">
                  {t("catalog.filters.availabilityLabel")}
                </Label>
                <SelectField
                  id="catalog-filter-availability"
                  value={filters.availability}
                  options={[
                    {
                      value: "all",
                      label: t("catalog.filters.allAvailability"),
                    },
                    {
                      value: "available",
                      label: t("catalog.filters.available"),
                    },
                    {
                      value: "unavailable",
                      label: t("catalog.filters.unavailable"),
                    },
                  ]}
                  onValueChange={(value) =>
                    setFilters((previous) => ({
                      ...previous,
                      availability: value as CatalogAvailabilityFilter,
                    }))
                  }
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {filteredItems
                  ? t("catalog.filters.count", {
                      shown: filteredItems.length,
                      total: items.length,
                    })
                  : ""}
              </p>
              {filtersActive ? (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  onClick={resetCatalogFilters}
                >
                  {t("catalog.filters.reset")}
                </Button>
              ) : null}
            </div>
          </div>

          {bulkError ? (
            <Alert variant="destructive">
              <AlertDescription>{bulkError}</AlertDescription>
            </Alert>
          ) : null}

          <div
            data-slot="catalog-bulk-toolbar"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium" aria-live="polite">
                {t("catalog.bulk.selected", { count: selectedItems.length })}
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={
                  !filteredItems ||
                  filteredItems.length === 0 ||
                  bulkPending ||
                  pending ||
                  pendingDeleteId !== null
                }
                onClick={selectVisibleCatalogItems}
              >
                {t("catalog.bulk.selectVisible")}
              </Button>
              {selectedItems.length > 0 ? (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  disabled={bulkPending}
                  onClick={clearCatalogSelection}
                >
                  {t("catalog.bulk.clear")}
                </Button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                id="catalog-bulk-available"
                variant="secondary"
                size="sm"
                disabled={
                  selectedItems.length === 0 ||
                  bulkPending ||
                  pending ||
                  pendingDeleteId !== null
                }
                onClick={() => openBulkConfirm(true)}
              >
                {t("catalog.bulk.markAvailable")}
              </Button>
              <Button
                type="button"
                id="catalog-bulk-unavailable"
                variant="outline"
                size="sm"
                disabled={
                  selectedItems.length === 0 ||
                  bulkPending ||
                  pending ||
                  pendingDeleteId !== null
                }
                onClick={() => openBulkConfirm(false)}
              >
                {t("catalog.bulk.markUnavailable")}
              </Button>
            </div>
          </div>
        </>
      ) : null}

      {loading && !items ? (
        <div role="status" aria-busy="true" className="grid gap-3">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner aria-hidden="true" className="size-4" />
            <span>{t("catalog.loading")}</span>
          </p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div key={index} className="grid gap-2 rounded-lg border border-border bg-card p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        </div>
      ) : items && items.length === 0 ? (
        <PageCard>
          <div className="grid gap-3 text-center">
            <p className="text-sm text-muted-foreground">{t("catalog.empty")}</p>
            <Button type="button" className="mx-auto" onClick={openCreate}>
              {t("catalog.add", { item: itemLabel })}
            </Button>
          </div>
        </PageCard>
      ) : items && filteredItems && filteredItems.length === 0 ? (
        <PageCard>
          <div className="grid gap-3 text-center">
            <p className="text-sm text-muted-foreground">
              {t("catalog.filters.emptyFiltered")}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mx-auto"
              onClick={resetCatalogFilters}
            >
              {t("catalog.filters.reset")}
            </Button>
          </div>
        </PageCard>
      ) : items && filteredItems ? (
        <>
          {viewMode === "list" ? (
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead className="bg-inset text-left text-xs text-secondary-text">
                  <tr>
                    <th scope="col" className="w-10 px-3 py-2" />
                    <th scope="col" className="px-3 py-2">{t("catalog.field.name")}</th>
                    <th scope="col" className="px-3 py-2">{t("catalog.field.price")}</th>
                    <th scope="col" className="px-3 py-2">{t("catalog.availability.available")}</th>
                    <th scope="col" className="px-3 py-2">{t("catalog.field.allergens")}</th>
                    <th scope="col" className="px-3 py-2">{t("catalog.field.allergensReviewed")}</th>
                    <th scope="col" className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const selected = selectedIds.includes(item.id);
                    const declarationLabel =
                      item.allergens.length > 0
                        ? t("catalog.allergens.declared", { value: item.allergens.join(", ") })
                        : item.allergensReviewed
                          ? t("catalog.allergens.noneDeclared")
                          : t("catalog.allergens.incomplete");
                    const reviewLabel = item.allergensReviewed
                      ? t("catalog.allergens.reviewedBadge")
                      : item.allergens.length === 0
                        ? t("catalog.allergens.requiresReview")
                        : t("catalog.allergens.pendingReview");
                    return (
                      <tr
                        key={item.id}
                        data-slot="catalog-item"
                        className={selected ? "border-t border-border bg-brand-soft" : "border-t border-border align-top"}
                      >
                        <td className="px-3 py-2">
                          <Checkbox
                            aria-label={t("catalog.bulk.selectItem", { name: item.name })}
                            checked={selected}
                            disabled={bulkPending}
                            onCheckedChange={(value) => toggleSelected(item.id, value === true)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="grid gap-0.5">
                            <span className="font-medium text-foreground">{item.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {item.category}
                              {item.dietaryTags.length > 0 ? ` · ${item.dietaryTags.join(", ")}` : ""}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          {formatPrice(item.price, item.currency, locale, t("catalog.priceMissing"))}
                        </td>
                        <td className="px-3 py-2">
                          <OperationalStatusBadge tone={item.available ? "success" : "neutral"}>
                            {item.available
                              ? t("catalog.availability.available")
                              : t("catalog.availability.unavailable")}
                          </OperationalStatusBadge>
                        </td>
                        <td className="px-3 py-2 text-xs text-secondary-text">
                          {declarationLabel}
                        </td>
                        <td className="px-3 py-2">
                          <OperationalStatusBadge
                            tone={
                              item.allergensReviewed
                                ? "success"
                                : item.allergens.length === 0
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {reviewLabel}
                          </OperationalStatusBadge>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap justify-end gap-1">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={pending || bulkPending || pendingDeleteId !== null}
                              onClick={() => openEdit(item)}
                            >
                              {t("catalog.edit")}
                            </Button>
                            {deleteId === item.id ? (
                              <>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  loading={pendingDeleteId === item.id}
                                  disabled={pendingDeleteId !== null || bulkPending}
                                  onClick={() => void deleteItem(item.id)}
                                >
                                  {t("catalog.confirmDelete")}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={pendingDeleteId !== null || bulkPending}
                                  onClick={() => setDeleteId(null)}
                                >
                                  {t("catalog.cancel")}
                                </Button>
                              </>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={pending || bulkPending || pendingDeleteId !== null}
                                onClick={() => setDeleteId(item.id)}
                              >
                                {t("catalog.delete")}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const selected = selectedIds.includes(item.id);
            const declarationLabel =
              item.allergens.length > 0
                ? t("catalog.allergens.declared", { value: item.allergens.join(", ") })
                : item.allergensReviewed
                  ? t("catalog.allergens.noneDeclared")
                  : t("catalog.allergens.incomplete");
            const reviewLabel = item.allergensReviewed
              ? t("catalog.allergens.reviewedBadge")
              : item.allergens.length === 0
                ? t("catalog.allergens.requiresReview")
                : t("catalog.allergens.pendingReview");
            return (
              <PageCard
                key={item.id}
                data-slot="catalog-item"
                className={selected ? "border-brand-soft-border bg-brand-soft" : undefined}
              >
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <div className="pt-1">
                        <Checkbox
                          aria-label={t("catalog.bulk.selectItem", {
                            name: item.name,
                          })}
                          checked={selectedIds.includes(item.id)}
                          disabled={bulkPending}
                          onCheckedChange={(value) =>
                            toggleSelected(item.id, value === true)
                          }
                        />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold">{item.name}</h2>
                        <p className="text-xs text-muted-foreground">
                          {item.category}
                        </p>
                      </div>
                    </div>
                    <OperationalStatusBadge tone={item.available ? "success" : "neutral"}>
                      {item.available
                        ? t("catalog.availability.available")
                        : t("catalog.availability.unavailable")}
                    </OperationalStatusBadge>
                  </div>
                  {item.description ? (
                    <p className="text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  ) : null}
                  <p className="text-sm font-medium">
                    {formatPrice(
                      item.price,
                      item.currency,
                      locale,
                      t("catalog.priceMissing"),
                    )}
                  </p>
                  {item.servicePeriod ? (
                    <p className="text-xs text-muted-foreground">
                      {t("catalog.servicePeriodValue", {
                        value:
                          servicePeriodOptions.find(
                            (option) => option.value === item.servicePeriod,
                          )?.label ?? item.servicePeriod,
                      })}
                    </p>
                  ) : null}
                  {item.dietaryTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {item.dietaryTags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-secondary-text" data-slot="catalog-allergens">
                      {declarationLabel}
                    </span>
                    <OperationalStatusBadge
                      tone={
                        item.allergensReviewed
                          ? "success"
                          : item.allergens.length === 0
                            ? "danger"
                            : "warning"
                      }
                    >
                      {reviewLabel}
                    </OperationalStatusBadge>
                  </div>
                  {item.seasonalUntil ? (
                    <p className="text-xs text-muted-foreground">
                      {t("catalog.seasonalUntilValue", {
                        date: item.seasonalUntil,
                      })}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={pending || bulkPending || pendingDeleteId !== null}
                      onClick={() => openEdit(item)}
                    >
                      {t("catalog.edit")}
                    </Button>
                    {deleteId === item.id ? (
                      <>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          loading={pendingDeleteId === item.id}
                          disabled={pendingDeleteId !== null || bulkPending}
                          onClick={() => void deleteItem(item.id)}
                        >
                          {t("catalog.confirmDelete")}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pendingDeleteId !== null || bulkPending}
                          onClick={() => setDeleteId(null)}
                        >
                          {t("catalog.cancel")}
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={pending || bulkPending || pendingDeleteId !== null}
                        onClick={() => setDeleteId(item.id)}
                      >
                        {t("catalog.delete")}
                      </Button>
                    )}
                  </div>
                </div>
              </PageCard>
            );
          })}
        </div>
          )}
        </>
      ) : null}

      <AlertDialog
        open={bulkTarget !== null}
        onOpenChange={(open) => {
          if (!open) setBulkTarget(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (bulkReturnFocusId) {
              document.getElementById(bulkReturnFocusId)?.focus();
            }
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bulkTarget
                ? t("catalog.bulk.confirmAvailableTitle")
                : t("catalog.bulk.confirmUnavailableTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("catalog.bulk.confirmDescription", {
                count: selectedItems.length,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="break-words text-sm text-foreground">
            {selectedItems
              .slice(0, 5)
              .map((item) => item.name)
              .join(", ")}
            {selectedItems.length > 5 ? "…" : ""}
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("catalog.bulk.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void confirmBulkAvailability();
              }}
            >
              {t("catalog.bulk.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
}
