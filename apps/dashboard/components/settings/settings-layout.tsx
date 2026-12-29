"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PageCard, PageLayout } from "@/components/acme/page";
import { cn } from "@/lib/utils";
import { SettingsTabsNav } from "./settings-tabs-nav";

export interface SettingsLayoutSection {
  id: string;
  label: string;
  description?: string;
  help?: ReactNode;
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
 * Shared Settings/Legal page distribution: Settings section tabs + page
 * heading/actions, optional local section nav, card sections and sticky
 * SaveBar, all built on the shared PageLayout/PageCard contract.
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
    <PageLayout
      title={title}
      description={description}
      actions={headerAside}
      subNav={<SettingsTabsNav />}
      className={className}
      contentClassName="gap-4"
    >
      {feedback ? (
        <div data-slot="settings-feedback" className="grid gap-4">
          {feedback}
        </div>
      ) : null}

      <div
        data-slot="settings-layout"
        className="grid items-start gap-5 lg:grid-cols-[12rem_minmax(0,1fr)]"
      >
        <nav
          aria-label={navLabel}
          data-slot="settings-layout-nav"
          className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:flex-col lg:overflow-visible"
        >
          {sections.map((section) => {
            const active = activeSection === section.id;
            return (
              <a
                key={section.id}
                href={`#${section.id}`}
                aria-current={active ? "true" : undefined}
                onClick={() => setActiveSection(section.id)}
                data-slot="settings-layout-nav-link"
                className={cn(
                  "whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors motion-reduce:transition-none",
                  active
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {section.label}
              </a>
            );
          })}
        </nav>

        <div
          data-slot="settings-layout-content"
          className="grid min-w-0 gap-4"
        >
          {sections.map((section) => (
            <PageCard
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-title`}
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="grid min-w-0 gap-1">
                  <h2
                    id={`${section.id}-title`}
                    className="text-base font-semibold"
                  >
                    {section.label}
                  </h2>
                  {section.description ? (
                    <p className="text-sm text-muted-foreground">
                      {section.description}
                    </p>
                  ) : null}
                </div>
                {section.help}
              </div>
              <div className="min-w-0">{section.content}</div>
            </PageCard>
          ))}
        </div>
      </div>

      {dirty ? (
        <div
          data-slot="settings-layout-savebar"
          className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-lg md:bottom-3"
        >
          <span className="text-sm text-muted-foreground">{dirtyLabel}</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
              onClick={onDiscard}
              disabled={saving}
            >
              {discardLabel}
            </button>
            <button
              type="button"
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-transparent bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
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
    </PageLayout>
  );
}
