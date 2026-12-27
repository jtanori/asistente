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
import { ErrorState } from "@/components/ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAppShell } from "./app-shell-provider";
import { api, isSessionChangedError } from "@/lib/api";
import { clearKnowledgeDraft } from "@/lib/knowledge-draft";
import {
  SESSION_CHANGED_EVENT,
  sameSession,
  sessionExpectationFromUser,
  setActiveSessionExpectation,
  type SessionExpectation,
} from "@/lib/session-guard";
import type { MeResponse } from "@/lib/types";

interface SessionGuardContextValue {
  verifySessionBeforeWrite: () => Promise<boolean>;
}

const SessionGuardContext = createContext<SessionGuardContextValue | null>(null);

export function SessionGuardProvider({
  children,
  appearance = "legacy",
}: {
  children: ReactNode;
  appearance?: "legacy" | "acme";
}) {
  const { t } = useI18n();
  const { user } = useAppShell();
  const [blockReason, setBlockReason] = useState<"changed" | "unverified" | null>(null);
  const expectedRef = useRef<SessionExpectation | null>(null);
  const capturedRef = useRef(false);
  const blockedRef = useRef(false);

  useEffect(() => {
    if (capturedRef.current) return;
    const next = sessionExpectationFromUser(user);
    if (!next) return;
    capturedRef.current = true;
    expectedRef.current = next;
    setActiveSessionExpectation(next);
  }, [user]);

  useEffect(() => {
    return () => {
      setActiveSessionExpectation(null);
    };
  }, []);

  const markSessionChanged = useCallback(() => {
    if (blockedRef.current) return;
    blockedRef.current = true;
    const expected = expectedRef.current;
    if (expected) {
      clearKnowledgeDraft(expected.tenantId, expected.userId);
    }
    setBlockReason("changed");
  }, []);

  useEffect(() => {
    function onSessionChanged() {
      markSessionChanged();
    }
    window.addEventListener(SESSION_CHANGED_EVENT, onSessionChanged);
    return () => {
      window.removeEventListener(SESSION_CHANGED_EVENT, onSessionChanged);
    };
  }, [markSessionChanged]);

  useEffect(() => {
    let active = true;

    function verifyIfVisible() {
      if (!active || blockedRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const expected = expectedRef.current;
      if (!expected) return;
      api<MeResponse>("me")
        .then((data) => {
          if (!active) return;
          const current = sessionExpectationFromUser(data.user);
          if (!sameSession(current, expected)) markSessionChanged();
        })
        .catch((cause: unknown) => {
          if (!active) return;
          if (isSessionChangedError(cause)) markSessionChanged();
        });
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") verifyIfVisible();
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", verifyIfVisible);
    window.addEventListener("pageshow", verifyIfVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", verifyIfVisible);
      window.removeEventListener("pageshow", verifyIfVisible);
    };
  }, [markSessionChanged]);

  const verifySessionBeforeWrite = useCallback(async (): Promise<boolean> => {
    if (blockedRef.current) return false;
    const expected = expectedRef.current;
    if (!expected) {
      blockedRef.current = true;
      setBlockReason("unverified");
      return false;
    }
    try {
      const data = await api<MeResponse>("me");
      const current = sessionExpectationFromUser(data.user);
      if (!sameSession(current, expected)) {
        markSessionChanged();
        return false;
      }
      return true;
    } catch (cause) {
      if (isSessionChangedError(cause)) {
        markSessionChanged();
        return false;
      }
      // Probe failure (network/5xx/abort): do not block containment here.
      // The API expected-session header remains the authoritative guard.
      return true;
    }
  }, [markSessionChanged]);

  const value = useMemo<SessionGuardContextValue>(
    () => ({ verifySessionBeforeWrite }),
    [verifySessionBeforeWrite],
  );

  if (blockReason) {
    const message =
      blockReason === "changed" ? t("session.changed") : t("session.unverified");
    if (appearance === "acme") {
      return (
        <main
          id="contenido"
          tabIndex={-1}
          className="grid min-h-svh place-items-center bg-background p-4 text-foreground"
        >
          <Alert variant="destructive" className="max-w-md">
            <AlertDescription className="text-sm text-foreground">
              {message}
            </AlertDescription>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 w-fit"
              onClick={() => window.location.reload()}
            >
              {t("session.reload")}
            </Button>
          </Alert>
        </main>
      );
    }
    return (
      <main id="contenido" tabIndex={-1} className="container page app-main">
        <ErrorState
          message={message}
          onRetry={() => window.location.reload()}
          retryLabel={t("session.reload")}
        />
      </main>
    );
  }

  return (
    <SessionGuardContext.Provider value={value}>
      {children}
    </SessionGuardContext.Provider>
  );
}

export function useSessionGuard(): SessionGuardContextValue {
  const context = useContext(SessionGuardContext);
  if (!context) throw new Error("useSessionGuard must be used inside SessionGuardProvider");
  return context;
}
