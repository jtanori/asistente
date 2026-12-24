"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface GuardEntry {
  dirty: boolean;
  onDiscard?: (() => void) | undefined;
  saveDraft?: (() => Promise<boolean>) | undefined;
}

interface PendingAction {
  run: () => void;
  target?: string | undefined;
  saveDraft?: (() => Promise<boolean>) | undefined;
}

interface UnsavedChangesContextValue {
  register: (
    id: string,
    dirty: boolean,
    onDiscard?: () => void,
    saveDraft?: () => Promise<boolean>,
  ) => void;
  unregister: (id: string) => void;
  confirmDiscard: (action: () => void, options?: { target?: string }) => void;
  hasUnsavedChanges: () => boolean;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const guardsRef = useRef(new Map<string, GuardEntry>());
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
    (action: () => void, options?: { target?: string }) => {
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

  useEffect(() => {
    if (!pending) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [pending]);

  function keepEditing() {
    if (saving) return;
    setPending(null);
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
      setPending(null);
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
          className="unsaved-dialog"
          aria-label="Cambios sin guardar"
          onClose={() => {
            if (!saving) setPending(null);
          }}
          onCancel={(event) => {
            event.preventDefault();
            keepEditing();
          }}
        >
          <h2 className="section-title">Cambios sin guardar</h2>
          <p className="muted">
            Si continúas, perderás los cambios que no has guardado.
          </p>
          <div className="unsaved-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={keepEditing}
            >
              Seguir editando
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
                  ? "Guardando…"
                  : targetIsProbar
                    ? "Guardar borrador y probar"
                    : "Guardar borrador y salir"}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={discardAndContinue}
            >
              {targetIsProbar ? "Descartar y probar" : "Descartar y salir"}
            </button>
          </div>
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
