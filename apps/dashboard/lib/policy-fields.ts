import type { MessageKey } from "./i18n";

export type OptionalPolicyKey =
  | "lateArrival"
  | "cancellation"
  | "pets"
  | "children"
  | "dressCode"
  | "takeoutDelivery"
  | "parking"
  | "accessibility";

export const POLICY_FIELDS: Array<{
  key: OptionalPolicyKey;
  labelKey: MessageKey;
}> = [
  { key: "lateArrival", labelKey: "knowledge.information.policy.lateArrival" },
  { key: "cancellation", labelKey: "knowledge.information.policy.cancellation" },
  { key: "pets", labelKey: "knowledge.information.policy.pets" },
  { key: "children", labelKey: "knowledge.information.policy.children" },
  { key: "dressCode", labelKey: "knowledge.information.policy.dressCode" },
  {
    key: "takeoutDelivery",
    labelKey: "knowledge.information.policy.takeoutDelivery",
  },
  { key: "parking", labelKey: "knowledge.information.policy.parking" },
  { key: "accessibility", labelKey: "knowledge.information.policy.accessibility" },
];
