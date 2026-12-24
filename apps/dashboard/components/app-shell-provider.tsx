"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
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
  refresh: () => void;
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
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [health, setHealth] = useState<DashboardHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthReloadKey, setHealthReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    api<MeResponse>("me", { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (controller.signal.aborted) return;
        setError(messageFromBody(cause, "No se pudo cargar tu cuenta."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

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
          messageFromBody(cause, "No se pudo verificar la salud del asistente."),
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

  const refresh = useCallback(() => {
    setLoading(true);
    setReloadKey((value) => value + 1);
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
