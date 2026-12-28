"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppShell } from "@/components/app-shell-provider";
import { useI18n } from "@/components/i18n-provider";
import { useSessionGuard } from "@/components/session-guard-provider";
import { useUnsavedChangesGuard } from "@/components/unsaved-changes-provider";
import { ApiError, api, issuesFromBody, messageFromBody } from "@/lib/api";
import {
  buildPayload,
  configKey,
  configToJson,
  normalizeLoadedConfig,
  parseJsonConfig,
  validateClient,
  type TenantConfig,
} from "@/lib/config-model";
import type { ApiIssue, SettingsResponse } from "@/lib/types";

export function useTenantConfigDraft() {
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const { user, refresh: refreshShellUser } = useAppShell();
  const { verifySessionBeforeWrite } = useSessionGuard();
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [baseConfig, setBaseConfig] = useState<TenantConfig | null>(null);
  const [baseKey, setBaseKey] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<"draft" | "publish" | null>(null);

  const fallbackName = user?.tenantName?.trim() || t("common.businessFallback");
  const fallbackNameRef = useRef(fallbackName);
  useEffect(() => {
    fallbackNameRef.current = fallbackName;
  }, [fallbackName]);

  const applyLoadedSettings = useCallback(
    (data: SettingsResponse, options?: { preserveFeedback?: boolean }) => {
      const source = data.draft ?? data.published ?? {};
      const next = normalizeLoadedConfig(source, fallbackNameRef.current);
      setSettings(data);
      setConfig(next);
      setBaseConfig(next);
      setBaseKey(configKey(next));
      setJsonText(configToJson(next));
      setJsonError(null);
      if (!options?.preserveFeedback) {
        setIssues([]);
        setNotice(null);
        setError(null);
      }
    },
    [],
  );

  const retrySettings = useCallback(() => {
    setLoading(true);
    setError(null);
    api<SettingsResponse>("settings")
      .then((data) => applyLoadedSettings(data))
      .catch((cause: unknown) =>
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? tRef.current("settings.loadError")
            : messageFromBody(cause, tRef.current("settings.loadError")),
        ),
      )
      .finally(() => setLoading(false));
  }, [applyLoadedSettings]);

  useEffect(() => {
    let active = true;
    api<SettingsResponse>("settings")
      .then((data) => {
        if (!active) return;
        applyLoadedSettings(data);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const fallback = tRef.current("settings.loadError");
        setError(
          cause instanceof ApiError && cause.status >= 500
            ? fallback
            : messageFromBody(cause, fallback),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyLoadedSettings]);

  const issuesByPath = useMemo(() => {
    const map = new Map<string, string>();
    for (const issue of issues) {
      if (!map.has(issue.path)) map.set(issue.path, issue.message);
    }
    return map;
  }, [issues]);

  const errorFor = useCallback(
    (path: string): string | undefined => issuesByPath.get(path),
    [issuesByPath],
  );

  const currentKey = config ? configKey(config) : "";
  const dirty = Boolean(config && (jsonError !== null || currentKey !== baseKey));
  const disabled = pending !== null || jsonError !== null;

  const discardLocalChanges = useCallback(() => {
    if (baseConfig) {
      setConfig(baseConfig);
      setJsonText(configToJson(baseConfig));
      setJsonError(null);
    }
    setIssues([]);
    setNotice(null);
    setError(null);
  }, [baseConfig]);

  const updateConfig = useCallback(
    (mutator: (draft: TenantConfig) => void) => {
      if (!config) return;
      const next = structuredClone(config);
      mutator(next);
      setConfig(next);
      if (jsonError === null) setJsonText(configToJson(next));
      setNotice(null);
      setIssues([]);
      setError(null);
    },
    [config, jsonError],
  );

  const discardJson = useCallback(() => {
    if (!config) return;
    setJsonText(configToJson(config));
    setJsonError(null);
    setIssues([]);
    setError(null);
  }, [config]);

  const changeJson = useCallback((value: string) => {
    setJsonText(value);
    setNotice(null);
    setIssues([]);
    setError(null);
    const parsed = parseJsonConfig(value, fallbackNameRef.current, tRef.current);
    if (!parsed.ok) {
      setJsonError(parsed.message);
      return;
    }
    setJsonError(null);
    setConfig(parsed.config);
  }, []);

  const save = useCallback(
    async (publish: boolean): Promise<boolean> => {
      if (!config || pending !== null) return false;
      if (jsonError !== null) {
        setNotice(null);
        return false;
      }
      const payload = buildPayload(config);
      const foundIssues = validateClient(
        payload,
        tRef.current,
        publish ? "publish" : "draft",
      );
      if (foundIssues.length > 0) {
        setIssues(foundIssues);
        setNotice(null);
        setError(null);
        return false;
      }

      setPending(publish ? "publish" : "draft");
      setIssues([]);
      setNotice(null);
      setError(null);
      try {
        if (!(await verifySessionBeforeWrite())) return false;
        const result = publish
          ? await api<{ version?: number }>("settings/publish", {
              method: "POST",
              body: { config: payload },
            })
          : await api<{ version?: number }>("settings/draft", {
              method: "PUT",
              body: { config: payload },
            });

        let nextSettings: SettingsResponse;
        try {
          nextSettings = await api<SettingsResponse>("settings");
        } catch {
          const current = settings;
          nextSettings = publish
            ? {
                published: payload,
                publishedVersion:
                  result.version ?? (current?.publishedVersion ?? 0) + 1,
                draft: null,
                draftVersion: null,
              }
            : {
                published: current?.published ?? null,
                publishedVersion: current?.publishedVersion ?? null,
                draft: payload,
                draftVersion: result.version ?? current?.draftVersion ?? 1,
              };
        }
        applyLoadedSettings(nextSettings, { preserveFeedback: true });
        if (publish) {
          const refreshed = await refreshShellUser();
          setNotice(
            refreshed
              ? tRef.current("settings.notice.published")
              : tRef.current("settings.notice.publishedPending"),
          );
        } else {
          setNotice(tRef.current("settings.notice.draftSaved"));
        }
        return true;
      } catch (cause) {
        const found = issuesFromBody(cause);
        if (found.length > 0) {
          setIssues(found);
        } else {
          const fallback = publish
            ? tRef.current("settings.error.publish")
            : tRef.current("settings.error.saveDraft");
          setError(
            cause instanceof ApiError && cause.status >= 500
              ? fallback
              : messageFromBody(cause, fallback),
          );
        }
        return false;
      } finally {
        setPending(null);
      }
    },
    [
      applyLoadedSettings,
      config,
      jsonError,
      pending,
      refreshShellUser,
      settings,
      verifySessionBeforeWrite,
    ],
  );

  useUnsavedChangesGuard(
    dirty,
    discardLocalChanges,
    () => save(false),
  );

  return {
    settings,
    config,
    jsonText,
    jsonError,
    issues,
    notice,
    error,
    loading,
    pending,
    dirty,
    disabled,
    errorFor,
    updateConfig,
    changeJson,
    discardJson,
    discardLocalChanges,
    retrySettings,
    save,
  };
}
