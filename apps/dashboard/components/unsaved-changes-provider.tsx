"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  createHistoryToken,
  ensureHistoryTracking,
  readHistoryIndex,
  readHistoryToken,
} from "@/lib/history-tracking";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface GuardEntry {
  dirty: boolean;
  onDiscard?: (() => void) | undefined;
  saveDraft?: (() => Promise<boolean>) | undefined;
}

interface PendingAction {
  run: () => void;
  target?: string | undefined;
  saveDraft?: (() => Promise<boolean>) | undefined;
  onCancel?: (() => void) | undefined;
}

interface UnsavedChangesContextValue {
  register: (
    id: string,
    dirty: boolean,
    onDiscard?: () => void,
    saveDraft?: () => Promise<boolean>,
  ) => void;
  unregister: (id: string) => void;
  confirmDiscard: (
    action: () => void,
    options?: { target?: string; onCancel?: () => void },
  ) => void;
  hasUnsavedChanges: () => boolean;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({
  children,
  appearance = "legacy",
}: {
  children: ReactNode;
  appearance?: "legacy" | "acme";
}) {
  const { t } = useI18n();
  const guardsRef = useRef(new Map<string, GuardEntry>());
  const blockedTraversalRef = useRef<{ targetIndex: number; target: string } | null>(null);
  const restoringTraversalRef = useRef(false);
  const allowedTraversalIndexRef = useRef<number | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const hasUnsavedChanges = useCallback(() => {
    for (const guard of guardsRef.current.values()) {
      if (guard.dirty) return true;
    }
    return false;
  }, []);

  const register = useCallback(
    (
      id: string,
      dirty: boolean,
      onDiscard?: () => void,
      saveDraft?: () => Promise<boolean>,
    ) => {
      guardsRef.current.set(id, { dirty, onDiscard, saveDraft });
    },
    [],
  );

  const unregister = useCallback((id: string) => {
    guardsRef.current.delete(id);
  }, []);

  const confirmDiscard = useCallback(
    (
      action: () => void,
      options?: { target?: string; onCancel?: () => void },
    ) => {
      if (!hasUnsavedChanges()) {
        action();
        return;
      }
      const savable = Array.from(guardsRef.current.values()).find(
        (guard) => guard.dirty && guard.saveDraft !== undefined,
      );
      setPending({
        run: action,
        target: options?.target,
        saveDraft: savable?.saveDraft,
        onCancel: options?.onCancel,
      });
    },
    [hasUnsavedChanges],
  );

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);

  useIsomorphicLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const { rendered, writeState } = ensureHistoryTracking();

    const openBlockedHistoryDialog = () => {
      const blocked = blockedTraversalRef.current;
      if (!blocked) {
        restoringTraversalRef.current = false;
        return;
      }
      restoringTraversalRef.current = false;
      confirmDiscard(
        () => {
          const target = blockedTraversalRef.current;
          if (!target) return;
          allowedTraversalIndexRef.current = target.targetIndex;
          const delta = target.targetIndex - rendered.index;
          if (delta !== 0) window.history.go(delta);
        },
        {
          target: blocked.target,
          onCancel: () => {
            blockedTraversalRef.current = null;
            restoringTraversalRef.current = false;
            allowedTraversalIndexRef.current = null;
          },
        },
      );
    };

    const onPopState = (event: PopStateEvent) => {
      const state = event.state;
      const token = readHistoryToken(state);
      const nextIndex = readHistoryIndex(state);
      if (!token || token !== rendered.token || nextIndex === null) {
        rendered.token = token ?? createHistoryToken();
        rendered.index = nextIndex ?? 0;
        writeState();
        return;
      }

      const allowedIndex = allowedTraversalIndexRef.current;
      if (allowedIndex !== null && nextIndex === allowedIndex) {
        allowedTraversalIndexRef.current = null;
        blockedTraversalRef.current = null;
        restoringTraversalRef.current = false;
        rendered.index = nextIndex;
        return;
      }

      const delta = nextIndex - rendered.index;
      if (delta === 0) {
        event.stopImmediatePropagation();
        if (restoringTraversalRef.current && blockedTraversalRef.current) {
          openBlockedHistoryDialog();
        }
        return;
      }

      if (
        blockedTraversalRef.current ||
        restoringTraversalRef.current ||
        allowedTraversalIndexRef.current !== null
      ) {
        event.stopImmediatePropagation();
        window.history.go(rendered.index - nextIndex);
        return;
      }

      if (!hasUnsavedChanges()) {
        rendered.index = nextIndex;
        return;
      }

      event.stopImmediatePropagation();
      blockedTraversalRef.current = {
        targetIndex: nextIndex,
        target: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      };
      restoringTraversalRef.current = true;
      window.history.go(-delta);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [confirmDiscard, hasUnsavedChanges]);

  useEffect(() => {
    if (!pending) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [pending]);

  function keepEditing() {
    if (saving) return;
    const onCancel = pending?.onCancel;
    setPending(null);
    onCancel?.();
  }

  function discardAndContinue() {
    if (saving) return;
    const action = pending?.run;
    setPending(null);
    for (const guard of guardsRef.current.values()) {
      if (guard.dirty) guard.onDiscard?.();
    }
    action?.();
  }

  const saveDraft = pending?.saveDraft;
  const targetIsProbar = Boolean(
    pending?.target && /(?:^|[?&])tab=probar(?:&|$)/.test(pending.target),
  );

  async function saveAndContinue() {
    if (!saveDraft || saving) return;
    setSaving(true);
    let saved = false;
    try {
      saved = await saveDraft();
    } catch {
      saved = false;
    } finally {
      setSaving(false);
    }
    if (!saved) {
      // Keep the operator on the page so the form can show why saving failed.
      const onCancel = pending?.onCancel;
      setPending(null);
      onCancel?.();
      return;
    }
    const action = pending?.run;
    setPending(null);
    action?.();
  }

  const value = useMemo<UnsavedChangesContextValue>(
    () => ({ register, unregister, confirmDiscard, hasUnsavedChanges }),
    [register, unregister, confirmDiscard, hasUnsavedChanges],
  );

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
      {pending ? (
        <dialog
          ref={dialogRef}
          className={
            appearance === "acme"
              ? "m-auto w-[min(420px,90vw)] max-w-[90vw] rounded-xl border border-border bg-card p-6 text-card-foreground shadow-lg backdrop:bg-scrim"
              : "unsaved-dialog"
          }
          aria-label={t("unsaved.title")}
          onClose={() => {
            if (!saving) setPending(null);
          }}
          onCancel={(event) => {
            event.preventDefault();
            keepEditing();
          }}
        >
          {appearance === "acme" ? (
            <>
              <h2 className="text-base font-semibold">{t("unsaved.title")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("unsaved.message")}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={keepEditing}
                >
                  {t("unsaved.keepEditing")}
                </Button>
                {saveDraft ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={saving}
                    onClick={() => {
                      void saveAndContinue();
                    }}
                  >
                    {saving
                      ? t("unsaved.saving")
                      : targetIsProbar
                        ? t("unsaved.saveDraftAndTest")
                        : t("unsaved.saveDraft")}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={discardAndContinue}
                >
                  {targetIsProbar
                    ? t("unsaved.discardAndTest")
                    : t("unsaved.discard")}
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="section-title">{t("unsaved.title")}</h2>
              <p className="muted">{t("unsaved.message")}</p>
              <div className="unsaved-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving}
                  onClick={keepEditing}
                >
                  {t("unsaved.keepEditing")}
                </button>
                {saveDraft ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => {
                      void saveAndContinue();
                    }}
                  >
                    {saving
                      ? t("unsaved.saving")
                      : targetIsProbar
                        ? t("unsaved.saveDraftAndTest")
                        : t("unsaved.saveDraft")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={discardAndContinue}
                >
                  {targetIsProbar
                    ? t("unsaved.discardAndTest")
                    : t("unsaved.discard")}
                </button>
              </div>
            </>
          )}
        </dialog>
      ) : null}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges(): UnsavedChangesContextValue {
  const context = useContext(UnsavedChangesContext);
  if (!context) throw new Error("useUnsavedChanges must be used inside UnsavedChangesProvider");
  return context;
}

export function useUnsavedChangesGuard(
  dirty: boolean,
  onDiscard?: () => void,
  saveDraft?: () => Promise<boolean>,
): void {
  const { register, unregister } = useUnsavedChanges();
  const id = useId();
  useEffect(() => {
    register(id, dirty, onDiscard, saveDraft);
  }, [id, dirty, onDiscard, saveDraft, register]);
  useEffect(() => {
    return () => unregister(id);
  }, [id, unregister]);
}
