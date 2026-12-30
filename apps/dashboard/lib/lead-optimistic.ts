import type { Lead } from "./types";

export type LeadOptimisticAction = "confirm" | "propose_time" | "decline";

export interface LeadOptimisticUpdate {
  leadId: string;
  status?: string;
  action?: LeadOptimisticAction;
  proposedTime?: string;
}

export function optimisticStatusForUpdate(
  update: LeadOptimisticUpdate,
): string | undefined {
  if (update.action === "confirm") return "converted";
  if (update.action === "decline") return "lost";
  if (update.action === "propose_time") return "contacted";
  return update.status;
}

export function applyOptimisticLeadUpdate(
  leads: Lead[],
  update: LeadOptimisticUpdate,
): Lead[] {
  const nextStatus = optimisticStatusForUpdate(update);
  return leads.map((lead) => {
    if (lead.id !== update.leadId) return lead;
    let next = lead;
    if (nextStatus) next = { ...next, status: nextStatus };
    if (
      update.action === "propose_time" &&
      update.proposedTime &&
      lead.reservation
    ) {
      next = {
        ...next,
        reservation: {
          ...lead.reservation,
          proposedTime: update.proposedTime,
        },
      };
    }
    return next;
  });
}
