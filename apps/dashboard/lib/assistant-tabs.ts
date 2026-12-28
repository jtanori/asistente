import type { MessageKey } from "./i18n";

export type AssistantTab =
  | "personalidad"
  | "reservas"
  | "atencion-humana"
  | "si-no-sabe";

export const ASSISTANT_TABS: ReadonlyArray<{
  id: AssistantTab;
  labelKey: MessageKey;
}> = [
  { id: "personalidad", labelKey: "assistant.tabs.personality" },
  { id: "reservas", labelKey: "assistant.tabs.reservations" },
  { id: "atencion-humana", labelKey: "assistant.tabs.humanAttention" },
  { id: "si-no-sabe", labelKey: "assistant.tabs.fallback" },
];

export function parseAssistantTab(value: string | null | undefined): AssistantTab {
  if (
    value === "personalidad" ||
    value === "reservas" ||
    value === "atencion-humana" ||
    value === "si-no-sabe"
  ) {
    return value;
  }
  return "personalidad";
}
