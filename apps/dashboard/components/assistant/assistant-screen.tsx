"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";
import { useSearchParams } from "next/navigation";
import { KnowledgeTab } from "./knowledge-tab";
import { PreviewTab } from "./preview-tab";
import { SettingsTab } from "./settings-tab";
import { SummaryTab } from "./summary-tab";

type AssistantTab = "resumen" | "conocimiento" | "configuracion" | "probar";

const TABS: ReadonlyArray<{ id: AssistantTab; labelKey: MessageKey }> = [
  { id: "resumen", labelKey: "assistant.tabs.summary" },
  { id: "conocimiento", labelKey: "assistant.tabs.knowledge" },
  { id: "configuracion", labelKey: "assistant.tabs.settings" },
  { id: "probar", labelKey: "assistant.tabs.preview" },
];

function parseTab(value: string | null): AssistantTab {
  if (
    value === "conocimiento" ||
    value === "configuracion" ||
    value === "probar"
  ) {
    return value;
  }
  return "resumen";
}

export function AssistantScreen() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const activeTab = parseTab(searchParams.get("tab"));

  return (
    <div className="assistant-page">
      <div>
        <h1 className="page-title">{t("assistant.title")}</h1>
        <p className="muted mt-4 flush">{t("assistant.subtitle")}</p>
      </div>

      <nav className="assistant-tabs" aria-label={t("assistant.tabs.label")}>
        {TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <Link
              key={tab.id}
              href={`/asistente?tab=${tab.id}`}
              className={`assistant-tab${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {t(tab.labelKey)}
            </Link>
          );
        })}
      </nav>

      <section className="assistant-panel" aria-label={t("assistant.contentLabel")}>
        {activeTab === "resumen" ? <SummaryTab /> : null}
        {activeTab === "conocimiento" ? <KnowledgeTab /> : null}
        {activeTab === "configuracion" ? <SettingsTab /> : null}
        {activeTab === "probar" ? <PreviewTab /> : null}
      </section>
    </div>
  );
}
