"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getVerticalPack } from "@ab/config";
import { PageCard, PageLayout } from "@/components/acme/page";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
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
      setDeleteId(null);
      if (editingId === id) closeForm();
      setNotice(t("catalog.notice.deleted"));
    } catch (cause) {
      setLoadError(messageFromBody(cause, t("catalog.error.delete")));
    } finally {
      setPendingDeleteId(null);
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshCatalog}
              loading={loading && Boolean(items)}
              disabled={loading && !items}
            >
              {t("catalog.refresh")}
            </Button>
            <Button type="button" size="sm" onClick={openCreate}>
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
                <Select
                  value={form.currency}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ currency: event.target.value })
                  }
                >
                  {pack?.currencies.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label={t("catalog.field.servicePeriod")}>
                <Select
                  value={form.servicePeriod}
                  disabled={pending}
                  onChange={(event) =>
                    updateForm({ servicePeriod: event.target.value })
                  }
                >
                  {servicePeriodOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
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

      {loading && !items ? (
        <div
          role="status"
          aria-busy="true"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner aria-hidden="true" className="size-4" />
          <span>{t("catalog.loading")}</span>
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
      ) : items ? (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const allergensLabel =
              item.allergens.length === 0
                ? t("catalog.allergens.unknown")
                : item.allergens.join(", ");
            return (
              <PageCard key={item.id} data-slot="catalog-item">
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold">{item.name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {item.category}
                      </p>
                    </div>
                    <Badge variant={item.available ? "successSoft" : "outline"} className="rounded-md">
                      {item.available
                        ? t("catalog.availability.available")
                        : t("catalog.availability.unavailable")}
                    </Badge>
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
                  <p className="text-xs text-muted-foreground" data-slot="catalog-allergens">
                    {t("catalog.allergens.label", { value: allergensLabel })}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.allergensReviewed
                      ? t("catalog.allergens.reviewed")
                      : t("catalog.allergens.unreviewed")}
                  </p>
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
                      disabled={pending || pendingDeleteId !== null}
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
                          disabled={pendingDeleteId !== null}
                          onClick={() => void deleteItem(item.id)}
                        >
                          {t("catalog.confirmDelete")}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pendingDeleteId !== null}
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
                        disabled={pending || pendingDeleteId !== null}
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
      ) : null}
    </PageLayout>
  );
}
