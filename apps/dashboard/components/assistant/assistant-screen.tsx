"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useI18n } from "@/components/i18n-provider";
import type { MessageKey } from "@/lib/i18n";
import { useSearchParams } from "next/navigation";
import { PreviewTab } from "./preview-tab";
import { SettingsTab } from "./settings-tab";
import { SummaryTab } from "./summary-tab";

type AssistantTab = "resumen" | "configuracion" | "probar";

type AssistantNavItem =
  | { id: AssistantTab; labelKey: MessageKey }
  | { href: string; labelKey: MessageKey };

const TABS: ReadonlyArray<AssistantNavItem> = [
  { id: "resumen", labelKey: "assistant.tabs.summary" },
  { href: "/knowledge", labelKey: "assistant.tabs.knowledge" },
  { id: "configuracion", labelKey: "assistant.tabs.settings" },
  { id: "probar", labelKey: "assistant.tabs.preview" },
];

function parseTab(value: string | null): AssistantTab {
  if (value === "configuracion" || value === "probar") {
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
          const href = "href" in tab ? tab.href : `/asistente?tab=${tab.id}`;
          const active = !("href" in tab) && tab.id === activeTab;
          return (
            <Link
              key={tab.labelKey}
              href={href}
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
        {activeTab === "configuracion" ? <SettingsTab /> : null}
        {activeTab === "probar" ? <PreviewTab /> : null}
      </section>
    </div>
  );
}
