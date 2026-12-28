"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useUnsavedChanges } from "@/components/unsaved-changes-provider";
import { useI18n } from "@/components/i18n-provider";
import {
  PageActions,
  PageContainer,
  PageDescription,
  PageHeader,
  PageTitle,
} from "@/components/acme/page";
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
    <PageContainer className="px-4 py-6 sm:p-6">
      <PageHeader>
        <div>
          <PageTitle>{t("assistant.title")}</PageTitle>
          <PageDescription>{t("assistant.subtitle")}</PageDescription>
        </div>
        <PageActions>
          <PreviewSheet
            open={previewOpen}
            onOpenChange={changePreview}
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
        </PageActions>
      </PageHeader>

      <AssistantConfig activeTab={activeTab} onTabChange={changeTab} />
    </PageContainer>
  );
}
