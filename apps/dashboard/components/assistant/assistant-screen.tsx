"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useUnsavedChanges } from "@/components/unsaved-changes-provider";
import { useI18n } from "@/components/i18n-provider";
import { PageLayout } from "@/components/acme/page";
import { Button } from "@/components/ui/button";
import { ASSISTANT_TABS, parseAssistantTab } from "@/lib/assistant-tabs";
import { AssistantConfig } from "./assistant-config";
import { PreviewSheet } from "./preview-sheet";
import { usePreviewSettings } from "./use-preview-settings";

export function AssistantScreen() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { confirmDiscard } = useUnsavedChanges();
  const { pack } = usePreviewSettings();
  const activeTab = parseAssistantTab(searchParams.get("tab"));
  const previewOpen = searchParams.get("preview") === "1";
  const activeTabMeta =
    ASSISTANT_TABS.find((tab) => tab.id === activeTab) ?? ASSISTANT_TABS[0]!;
  const activeTabTitle =
    activeTab === "reservas" &&
    pack &&
    pack.id !== "generic" &&
    pack.id !== "restaurant"
      ? pack.vocabulary.leads[locale]
      : t(activeTabMeta.labelKey);
  const activeTabDescription =
    activeTab === "personalidad"
      ? t("assistant.description.personality")
      : activeTab === "reservas"
        ? t("assistant.description.reservations")
        : activeTab === "atencion-humana"
          ? t("assistant.description.handoff")
          : t("assistant.fallbackHelp");

  function changePreview(open: boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (open) params.set("preview", "1");
    else params.delete("preview");
    const query = params.toString();
    router.replace(`/assistant${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <PageLayout
      title={activeTabTitle}
      description={activeTabDescription}
      actions={
        <PreviewSheet
          open={previewOpen}
          onOpenChange={changePreview}
          assistantHref={`/assistant?tab=${activeTab}`}
          trigger={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={(event) => {
                event.preventDefault();
                confirmDiscard(() => changePreview(true), {
                  target: "/assistant?preview=1",
                });
              }}
            >
              {t("preview.title")}
            </Button>
          }
        />
      }
    >
      <AssistantConfig activeTab={activeTab} />
    </PageLayout>
  );
}
