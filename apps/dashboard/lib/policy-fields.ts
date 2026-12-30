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
  placeholderKey: MessageKey;
}> = [
  {
    key: "lateArrival",
    labelKey: "knowledge.information.policy.lateArrival",
    placeholderKey: "knowledge.information.policy.lateArrivalPlaceholder",
  },
  {
    key: "cancellation",
    labelKey: "knowledge.information.policy.cancellation",
    placeholderKey: "knowledge.information.policy.cancellationPlaceholder",
  },
  {
    key: "pets",
    labelKey: "knowledge.information.policy.pets",
    placeholderKey: "knowledge.information.policy.petsPlaceholder",
  },
  {
    key: "children",
    labelKey: "knowledge.information.policy.children",
    placeholderKey: "knowledge.information.policy.childrenPlaceholder",
  },
  {
    key: "dressCode",
    labelKey: "knowledge.information.policy.dressCode",
    placeholderKey: "knowledge.information.policy.dressCodePlaceholder",
  },
  {
    key: "takeoutDelivery",
    labelKey: "knowledge.information.policy.takeoutDelivery",
    placeholderKey: "knowledge.information.policy.takeoutDeliveryPlaceholder",
  },
  {
    key: "parking",
    labelKey: "knowledge.information.policy.parking",
    placeholderKey: "knowledge.information.policy.parkingPlaceholder",
  },
  {
    key: "accessibility",
    labelKey: "knowledge.information.policy.accessibility",
    placeholderKey: "knowledge.information.policy.accessibilityPlaceholder",
  },
];
