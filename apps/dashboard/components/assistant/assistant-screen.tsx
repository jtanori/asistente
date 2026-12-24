"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useSearchParams } from "next/navigation";
import { KnowledgeTab } from "./knowledge-tab";
import { PreviewTab } from "./preview-tab";
import { SettingsTab } from "./settings-tab";
import { SummaryTab } from "./summary-tab";

type AssistantTab = "resumen" | "conocimiento" | "configuracion" | "probar";

const TABS: Array<{ id: AssistantTab; label: string }> = [
  { id: "resumen", label: "Resumen" },
  { id: "conocimiento", label: "Conocimiento" },
  { id: "configuracion", label: "Configuración" },
  { id: "probar", label: "Probar" },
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
  const searchParams = useSearchParams();
  const activeTab = parseTab(searchParams.get("tab"));

  return (
    <div className="assistant-page">
      <div>
        <h1 className="page-title">Asistente</h1>
        <p className="muted mt-4 flush">
          Revisa cómo está trabajando tu asistente, enséñale respuestas y ajusta su configuración.
        </p>
      </div>

      <nav className="assistant-tabs" aria-label="Secciones de Asistente">
        {TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <Link
              key={tab.id}
              href={`/asistente?tab=${tab.id}`}
              className={`assistant-tab${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <section className="assistant-panel" aria-label="Contenido del asistente">
        {activeTab === "resumen" ? <SummaryTab /> : null}
        {activeTab === "conocimiento" ? <KnowledgeTab /> : null}
        {activeTab === "configuracion" ? <SettingsTab /> : null}
        {activeTab === "probar" ? <PreviewTab /> : null}
      </section>
    </div>
  );
}
