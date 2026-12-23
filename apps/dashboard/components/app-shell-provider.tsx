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
import type { MeResponse, MeUser } from "@/lib/types";

interface AppShellContextValue {
  user: MeUser | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function AppShellProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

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

  const refresh = useCallback(() => {
    setLoading(true);
    setReloadKey((value) => value + 1);
  }, []);

  const value = useMemo<AppShellContextValue>(
    () => ({ user, loading, error, refresh }),
    [user, loading, error, refresh],
  );

  return <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>;
}

export function useAppShell(): AppShellContextValue {
  const context = useContext(AppShellContext);
  if (!context) throw new Error("useAppShell must be used inside AppShellProvider");
  return context;
}
