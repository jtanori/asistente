"use client";

import { useRouter } from "next/navigation";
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
}

interface PendingAction {
  run: () => void;
}

interface UnsavedChangesContextValue {
  register: (id: string, dirty: boolean, onDiscard?: () => void) => void;
  confirmDiscard: (action: () => void) => void;
  hasUnsavedChanges: () => boolean;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const guardsRef = useRef(new Map<string, GuardEntry>());
  const [pending, setPending] = useState<PendingAction | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const hasUnsavedChanges = useCallback(() => {
    for (const guard of guardsRef.current.values()) {
      if (guard.dirty) return true;
    }
    return false;
  }, []);

  const register = useCallback((id: string, dirty: boolean, onDiscard?: () => void) => {
    guardsRef.current.set(id, { dirty, onDiscard });
  }, []);

  const confirmDiscard = useCallback(
    (action: () => void) => {
      if (!hasUnsavedChanges()) {
        action();
        return;
      }
      setPending({ run: action });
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
    function onClick(event: MouseEvent) {
      if (!hasUnsavedChanges()) return;
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/") || href.startsWith("//")) return;

      event.preventDefault();
      event.stopPropagation();
      confirmDiscard(() => {
        router.push(href);
      });
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [confirmDiscard, hasUnsavedChanges, router]);

  useEffect(() => {
    if (!pending) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [pending]);

  function keepEditing() {
    setPending(null);
  }

  function discardAndContinue() {
    const action = pending?.run;
    setPending(null);
    for (const guard of guardsRef.current.values()) {
      if (guard.dirty) guard.onDiscard?.();
    }
    action?.();
  }

  const value = useMemo<UnsavedChangesContextValue>(
    () => ({ register, confirmDiscard, hasUnsavedChanges }),
    [register, confirmDiscard, hasUnsavedChanges],
  );

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
      {pending ? (
        <dialog
          ref={dialogRef}
          className="unsaved-dialog"
          aria-label="Cambios sin guardar"
          onClose={() => setPending(null)}
          onCancel={(event) => {
            event.preventDefault();
            setPending(null);
          }}
        >
          <h2 className="section-title">Cambios sin guardar</h2>
          <p className="muted">
            Si continúas, perderás los cambios que no has guardado.
          </p>
          <div className="unsaved-actions">
            <button type="button" className="btn btn-primary" onClick={keepEditing}>
              Seguir editando
            </button>
            <button type="button" className="btn btn-secondary" onClick={discardAndContinue}>
              Descartar y salir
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
): void {
  const { register } = useUnsavedChanges();
  const id = useId();
  useEffect(() => {
    register(id, dirty, onDiscard);
    return () => register(id, false);
  }, [id, dirty, onDiscard, register]);
}
