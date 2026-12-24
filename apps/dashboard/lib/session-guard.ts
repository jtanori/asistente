import type { MeUser } from "./types";

export const EXPECTED_TENANT_HEADER = "x-ab-expected-tenant";
export const EXPECTED_USER_HEADER = "x-ab-expected-user";
export const SESSION_CHANGED_EVENT = "ab:session-changed";
export const SESSION_CHANGED_MESSAGE =
  "Tu sesión cambió. Recarga la página para continuar.";
export const SESSION_UNVERIFIED_MESSAGE =
  "No se pudo verificar la sesión. Recarga la página para continuar.";

export interface SessionExpectation {
  tenantId: string;
  userId: string;
}

let activeExpectation: SessionExpectation | null = null;

export function sessionExpectationFromUser(
  user: Pick<MeUser, "tenantId" | "id"> | null | undefined,
): SessionExpectation | null {
  if (!user?.tenantId || !user.id) return null;
  return { tenantId: user.tenantId, userId: user.id };
}

export function sameSession(
  left: SessionExpectation | null,
  right: SessionExpectation | null,
): boolean {
  return Boolean(
    left &&
      right &&
      left.tenantId === right.tenantId &&
      left.userId === right.userId,
  );
}

/** In-memory, per-tab expectation consumed by lib/api.ts. Never persisted. */
export function setActiveSessionExpectation(
  expectation: SessionExpectation | null,
): void {
  activeExpectation = expectation;
}

export function getActiveSessionExpectation(): SessionExpectation | null {
  return activeExpectation;
}

export function activeSessionHeaders(): Record<string, string> {
  if (!activeExpectation) return {};
  return {
    [EXPECTED_TENANT_HEADER]: activeExpectation.tenantId,
    [EXPECTED_USER_HEADER]: activeExpectation.userId,
  };
}
