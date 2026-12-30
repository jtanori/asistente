"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useUnsavedChanges } from "@/components/unsaved-changes-provider";
import { useI18n } from "@/components/i18n-provider";
import { PageLayout } from "@/components/acme/page";
import { Button } from "@/components/ui/button";
import { parseAssistantTab, type AssistantTab } from "@/lib/assistant-tabs";
import { AssistantConfig } from "./assistant-config";
import { PreviewSheet } from "./preview-sheet";

export function AssistantScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { confirmDiscard } = useUnsavedChanges();
  const activeTab = parseAssistantTab(searchParams.get("tab"));
  const previewOpen = searchParams.get("preview") === "1";

  function changeTab(next: AssistantTab) {
    router.push(`/assistant?tab=${next}`, { scroll: false });
  }

  function changePreview(open: boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (open) params.set("preview", "1");
    else params.delete("preview");
    const query = params.toString();
    router.replace(`/assistant${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <PageLayout
      title={t("assistant.title")}
      description={t("assistant.subtitle")}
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
      <AssistantConfig activeTab={activeTab} onTabChange={changeTab} />
    </PageLayout>
  );
}
