import type { ConversationAction, ConversationOwner } from "./types.ts";

/**
 * Legal transitions only:
 *   automated       + request_handoff -> handoff_requested
 *   automated       + acknowledge     -> human_owned
 *   handoff_requested + acknowledge   -> human_owned
 *   handoff_requested + release|resolve -> automated
 *   human_owned     + release|resolve -> automated
 */
const TRANSITIONS: Record<ConversationOwner, Partial<Record<ConversationAction, ConversationOwner>>> =
  {
    automated: {
      request_handoff: "handoff_requested",
      acknowledge: "human_owned",
    },
    handoff_requested: {
      acknowledge: "human_owned",
      release: "automated",
      resolve: "automated",
    },
    human_owned: {
      release: "automated",
      resolve: "automated",
    },
  };

export class InvalidTransitionError extends Error {
  readonly owner: ConversationOwner;
  readonly action: ConversationAction;

  constructor(owner: ConversationOwner, action: ConversationAction) {
    super(`Invalid conversation transition: ${owner} + ${action}`);
    this.name = "InvalidTransitionError";
    this.owner = owner;
    this.action = action;
  }
}

export function transition(owner: ConversationOwner, action: ConversationAction): ConversationOwner {
  const next = TRANSITIONS[owner][action];
  if (next === undefined) {
    throw new InvalidTransitionError(owner, action);
  }
  return next;
}

/**
 * The single gate that decides whether the assistant may answer by itself.
 * Customers are protected by keeping this false for every non-automated owner.
 */
export function shouldAutoRespond(owner: ConversationOwner): boolean {
  return owner === "automated";
}
