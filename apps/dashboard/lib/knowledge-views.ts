export type KnowledgeView =
  | "questions"
  | "translations"
  | "gaps"
  | "information";

export const KNOWLEDGE_VIEWS: ReadonlyArray<{
  id: KnowledgeView;
  labelKey:
    | "knowledge.tabs.questions"
    | "knowledge.tabs.translations"
    | "knowledge.tabs.gaps"
    | "knowledge.tabs.information";
}> = [
  { id: "questions", labelKey: "knowledge.tabs.questions" },
  { id: "translations", labelKey: "knowledge.tabs.translations" },
  { id: "gaps", labelKey: "knowledge.tabs.gaps" },
  { id: "information", labelKey: "knowledge.tabs.information" },
];

export function parseKnowledgeView(value: string | null | undefined): KnowledgeView {
  if (
    value === "translations" ||
    value === "gaps" ||
    value === "information"
  ) {
    return value;
  }
  return "questions";
}

export function knowledgeViewHref(view: KnowledgeView): string {
  return view === "questions" ? "/knowledge" : `/knowledge?view=${view}`;
}
