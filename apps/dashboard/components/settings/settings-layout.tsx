"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SettingsLayoutSection {
  id: string;
  label: string;
  description?: string;
  content: ReactNode;
}

export interface SettingsLayoutProps {
  title: ReactNode;
  description?: ReactNode;
  sections: SettingsLayoutSection[];
  dirty?: boolean;
  saving?: boolean;
  saveDisabled?: boolean;
  onSave?: () => void | Promise<void>;
  onDiscard?: () => void;
  saveLabel?: string;
  discardLabel?: string;
  dirtyLabel?: string;
  navLabel?: string;
  headerAside?: ReactNode;
  feedback?: ReactNode;
  className?: string;
  /** Re-run hash positioning when async section content finishes loading. */
  scrollKey?: string;
}

/**
 * Controlled settings layout modelled after the ACME-UI settings-layout
 * contract: anchor navigation with scrollspy, one card per consumer section,
 * sticky SaveBar controlled by `dirty`/`saving`, and no owned business state.
 */
export function SettingsLayout({
  title,
  description,
  sections,
  dirty = false,
  saving = false,
  saveDisabled = false,
  onSave,
  onDiscard,
  saveLabel = "Guardar cambios",
  discardLabel = "Descartar",
  dirtyLabel = "Cambios sin guardar",
  navLabel = "Secciones",
  headerAside,
  feedback,
  className,
  scrollKey = "",
}: SettingsLayoutProps) {
  const [activeSection, setActiveSection] = useState<string | undefined>(
    () => sections[0]?.id,
  );
  const sectionIdsKey = sections.map((section) => section.id).join(",");

  useEffect(() => {
    const ids = sectionIdsKey.split(",").filter(Boolean);
    if (ids.length === 0) return;

    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );

    for (const id of ids) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    const frame = window.requestAnimationFrame(() => {
      const hash = window.location.hash.slice(1);
      if (!hash || !ids.includes(hash)) return;
      document.getElementById(hash)?.scrollIntoView({ block: "start" });
    });
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [sectionIdsKey, scrollKey]);

  return (
    <div className={cn("settings-layout-page", className)}>
      <header className="settings-layout-header">
        <div className="config-heading">
          <h1 className="page-title">{title}</h1>
          {description ? <p className="muted flush">{description}</p> : null}
        </div>
        {headerAside ? <div className="settings-header-aside">{headerAside}</div> : null}
      </header>

      {feedback ? <div className="settings-feedback stack">{feedback}</div> : null}

      <div className="settings-layout">
        <nav aria-label={navLabel} className="settings-layout-nav">
          {sections.map((section) => {
            const active = activeSection === section.id;
            return (
              <a
                key={section.id}
                href={`#${section.id}`}
                aria-current={active ? "true" : undefined}
                onClick={() => setActiveSection(section.id)}
                className={
                  active
                    ? "settings-layout-nav-link active"
                    : "settings-layout-nav-link"
                }
              >
                {section.label}
              </a>
            );
          })}
        </nav>

        <div className="settings-layout-content">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="settings-card"
              aria-labelledby={`${section.id}-title`}
            >
              <div className="settings-card-header">
                <h2 id={`${section.id}-title`} className="section-title flush">
                  {section.label}
                </h2>
                {section.description ? (
                  <p className="meta mt-4 flush">{section.description}</p>
                ) : null}
              </div>
              <div className="settings-card-content">{section.content}</div>
            </section>
          ))}
        </div>
      </div>

      {dirty ? (
        <div data-slot="settings-layout-savebar" className="settings-savebar">
          <span className="meta">{dirtyLabel}</span>
          <div className="row action-row">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onDiscard}
              disabled={saving}
            >
              {discardLabel}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void onSave?.();
              }}
              disabled={saving || saveDisabled || !onSave}
            >
              {saveLabel}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
