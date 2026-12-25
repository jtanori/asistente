"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "@/components/i18n-provider";
import { api, messageFromBody } from "@/lib/api";
import { resolveTimeZone } from "@/lib/format";
import type {
  DashboardHealth,
  MeResponse,
  MeUser,
  ShellHealthStatus,
} from "@/lib/types";

interface AppShellContextValue {
  user: MeUser | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<boolean>;
  tenantTimezone: string;
}

interface ShellHealthContextValue {
  health: DashboardHealth | null;
  loading: boolean;
  error: string | null;
  status: ShellHealthStatus;
  refresh: () => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);
const ShellHealthContext = createContext<ShellHealthContextValue | null>(null);

const HEALTH_POLL_MS = 60_000;

export function AppShellProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const userRequestSeq = useRef(0);

  const [health, setHealth] = useState<DashboardHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthReloadKey, setHealthReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const seq = ++userRequestSeq.current;

    api<MeResponse>("me", { signal: controller.signal })
      .then((data) => {
        if (!active || seq !== userRequestSeq.current) return;
        setUser(data.user);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!active || seq !== userRequestSeq.current) return;
        if (controller.signal.aborted) return;
        setError(messageFromBody(cause, tRef.current("shell.error.userLoad")));
      })
      .finally(() => {
        if (active && seq === userRequestSeq.current) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    api<DashboardHealth>("dashboard/health", { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setHealthError(null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (controller.signal.aborted) return;
        setHealth(null);
        setHealthError(
          messageFromBody(cause, tRef.current("shell.error.healthLoad")),
        );
      })
      .finally(() => {
        if (active) setHealthLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [healthReloadKey]);

  useEffect(() => {
    function refreshIfVisible() {
      if (document.visibilityState === "visible") {
        setHealthReloadKey((value) => value + 1);
      }
    }

    const interval = window.setInterval(refreshIfVisible, HEALTH_POLL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, []);

  const refresh = useCallback(async (): Promise<boolean> => {
    const seq = ++userRequestSeq.current;
    setLoading(true);
    try {
      const data = await api<MeResponse>("me");
      if (seq !== userRequestSeq.current) return true;
      setUser(data.user);
      setError(null);
      return true;
    } catch (cause) {
      if (seq !== userRequestSeq.current) return false;
      setError(messageFromBody(cause, tRef.current("shell.error.userLoad")));
      return false;
    } finally {
      if (seq === userRequestSeq.current) setLoading(false);
    }
  }, []);

  const refreshHealth = useCallback(() => {
    setHealthLoading(true);
    setHealthReloadKey((value) => value + 1);
  }, []);

  const value = useMemo<AppShellContextValue>(
    () => ({
      user,
      loading,
      error,
      refresh,
      tenantTimezone: resolveTimeZone(user?.tenantTimezone),
    }),
    [user, loading, error, refresh],
  );

  const healthStatus: ShellHealthStatus = health ? health.status : "unknown";
  const healthValue = useMemo<ShellHealthContextValue>(
    () => ({
      health,
      loading: healthLoading,
      error: healthError,
      status: healthStatus,
      refresh: refreshHealth,
    }),
    [health, healthLoading, healthError, healthStatus, refreshHealth],
  );

  return (
    <AppShellContext.Provider value={value}>
      <ShellHealthContext.Provider value={healthValue}>
        {children}
      </ShellHealthContext.Provider>
    </AppShellContext.Provider>
  );
}

export function useAppShell(): AppShellContextValue {
  const context = useContext(AppShellContext);
  if (!context) throw new Error("useAppShell must be used inside AppShellProvider");
  return context;
}

export function useTenantTimezone(): string {
  return useAppShell().tenantTimezone;
}

export function useShellHealth(): ShellHealthContextValue {
  const context = useContext(ShellHealthContext);
  if (!context) throw new Error("useShellHealth must be used inside AppShellProvider");
  return context;
}
