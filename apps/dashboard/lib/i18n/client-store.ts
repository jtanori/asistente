"use client";

import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  writeStoredLocale,
  type Locale,
} from "./index";

let memoryLocale: Locale | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function readMemoryLocale(): Locale {
  if (memoryLocale !== null) return memoryLocale;
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    memoryLocale = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    memoryLocale = DEFAULT_LOCALE;
  }
  return memoryLocale;
}

function onStorage(event: StorageEvent): void {
  if (event.key !== LOCALE_STORAGE_KEY) return;
  memoryLocale = normalizeLocale(event.newValue);
  notify();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function getClientLocale(): Locale {
  return readMemoryLocale();
}

export function getServerLocale(): Locale {
  return DEFAULT_LOCALE;
}

export function setClientLocale(next: Locale): void {
  const normalized = normalizeLocale(next);
  memoryLocale = normalized;
  writeStoredLocale(normalized);
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalized;
  }
  notify();
}
