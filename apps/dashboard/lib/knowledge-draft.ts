export interface KnowledgeDraft {
  id: string | null;
  category: string;
  locale: string;
  question: string;
  answer: string;
  updatedAt: string | null;
}

const DRAFT_KEY_PREFIX = "ab.knowledge.draft.v1";

function draftStorageKey(tenantId: string, userId: string): string {
  return `${DRAFT_KEY_PREFIX}:${tenantId}:${userId}`;
}

function parseKnowledgeDraft(raw: string): KnowledgeDraft | null {
  try {
    const value = JSON.parse(raw) as Partial<KnowledgeDraft> | null;
    if (!value || typeof value !== "object") return null;
    if (
      typeof value.category !== "string" ||
      typeof value.question !== "string" ||
      typeof value.answer !== "string" ||
      (value.locale !== "es" && value.locale !== "en")
    ) {
      return null;
    }
    return {
      id: typeof value.id === "string" ? value.id : null,
      category: value.category,
      locale: value.locale,
      question: value.question,
      answer: value.answer,
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : null,
    };
  } catch {
    return null;
  }
}

function sameDraft(left: KnowledgeDraft, right: KnowledgeDraft): boolean {
  return (
    left.id === right.id &&
    left.category === right.category &&
    left.locale === right.locale &&
    left.question === right.question &&
    left.answer === right.answer &&
    left.updatedAt === right.updatedAt
  );
}

export function readKnowledgeDraft(
  tenantId: string | undefined,
  userId: string | undefined,
): KnowledgeDraft | null {
  if (!tenantId || !userId || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(draftStorageKey(tenantId, userId));
    return raw ? parseKnowledgeDraft(raw) : null;
  } catch {
    return null;
  }
}

export function writeKnowledgeDraft(
  tenantId: string,
  userId: string,
  draft: KnowledgeDraft,
): void {
  try {
    window.sessionStorage.setItem(draftStorageKey(tenantId, userId), JSON.stringify(draft));
  } catch {
    // sessionStorage may be unavailable (private mode/quota); drafts are best-effort.
  }
}

export function clearKnowledgeDraft(
  tenantId: string | undefined,
  userId: string | undefined,
): void {
  if (!tenantId || !userId || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(draftStorageKey(tenantId, userId));
  } catch {
    // ignore storage errors
  }
}

export function clearKnowledgeDraftIfMatches(
  tenantId: string | undefined,
  userId: string | undefined,
  submitted: KnowledgeDraft,
): void {
  if (!tenantId || !userId || typeof window === "undefined") return;
  try {
    const key = draftStorageKey(tenantId, userId);
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return;
    const stored = parseKnowledgeDraft(raw);
    if (stored && sameDraft(stored, submitted)) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAllKnowledgeDrafts(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (key?.startsWith(`${DRAFT_KEY_PREFIX}:`)) keysToRemove.push(key);
    }
    for (const key of keysToRemove) window.sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}
