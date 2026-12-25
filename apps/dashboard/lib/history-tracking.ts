const HISTORY_TOKEN_KEY = "__ab_history_token";
const HISTORY_INDEX_KEY = "__ab_history_index";

export interface RenderedHistoryState {
  token: string;
  index: number;
}

export interface HistoryTracking {
  rendered: RenderedHistoryState;
  writeState: () => void;
}

let singleton: HistoryTracking | null = null;

export function createHistoryToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function asRecord(state: unknown): Record<string, unknown> | null {
  return state && typeof state === "object"
    ? (state as Record<string, unknown>)
    : null;
}

export function readHistoryToken(state: unknown): string | null {
  const token = asRecord(state)?.[HISTORY_TOKEN_KEY];
  return typeof token === "string" && token.length > 0 ? token : null;
}

export function readHistoryIndex(state: unknown): number | null {
  const index = asRecord(state)?.[HISTORY_INDEX_KEY];
  return typeof index === "number" && Number.isInteger(index) && index >= 0
    ? index
    : null;
}

function withMarker(
  state: unknown,
  token: string,
  index: number,
): Record<string, unknown> {
  return {
    ...(asRecord(state) ?? {}),
    [HISTORY_TOKEN_KEY]: token,
    [HISTORY_INDEX_KEY]: index,
  };
}

/**
 * Installs a single history index/token tracker before Next's router patches
 * history, so popstate handlers can detect real Back/Forward deltas and accept
 * navigations through history.go without truncating Forward history.
 */
export function ensureHistoryTracking(): HistoryTracking {
  if (typeof window === "undefined") {
    return { rendered: { token: "", index: 0 }, writeState: () => {} };
  }
  if (singleton) return singleton;

  const originalPushState = window.history.pushState.bind(window.history);
  const originalReplaceState = window.history.replaceState.bind(window.history);
  const rendered: RenderedHistoryState = {
    token: readHistoryToken(window.history.state) ?? createHistoryToken(),
    index: readHistoryIndex(window.history.state) ?? 0,
  };

  const writeState = () => {
    try {
      originalReplaceState(
        withMarker(window.history.state, rendered.token, rendered.index),
        "",
        window.location.href,
      );
    } catch {
      // History can be unavailable in restricted embedding environments.
    }
  };

  window.history.pushState = function pushState(data, unused, url) {
    rendered.index += 1;
    originalPushState(withMarker(data, rendered.token, rendered.index), unused, url);
  };
  window.history.replaceState = function replaceState(data, unused, url) {
    originalReplaceState(withMarker(data, rendered.token, rendered.index), unused, url);
  };

  if (
    readHistoryToken(window.history.state) === null ||
    readHistoryIndex(window.history.state) === null
  ) {
    writeState();
  }

  singleton = { rendered, writeState };
  return singleton;
}
