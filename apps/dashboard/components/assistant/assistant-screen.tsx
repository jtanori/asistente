"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  const activeTab = parseAssistantTab(searchParams.get("tab"));
  const previewFromUrl = searchParams.get("preview") === "1";
  const [previewOpen, setPreviewOpen] = useState(previewFromUrl);

  function changeTab(next: AssistantTab) {
    router.push(`/assistant?tab=${next}`, { scroll: false });
  }

  function changePreview(open: boolean) {
    setPreviewOpen(open);
    if (!open && previewFromUrl) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("preview");
      const query = params.toString();
      router.replace(`/assistant${query ? `?${query}` : ""}`, { scroll: false });
    }
  }

  return (
    <PageContainer className="px-4 py-6 sm:p-6">
      <PageHeader>
        <div>
          <PageTitle>{t("assistant.title")}</PageTitle>
          <PageDescription>{t("assistant.subtitle")}</PageDescription>
        </div>
        <PageActions>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setPreviewOpen(true)}
          >
            {t("preview.title")}
          </Button>
        </PageActions>
      </PageHeader>

      <AssistantConfig activeTab={activeTab} onTabChange={changeTab} />

      <PreviewSheet
        open={previewOpen}
        onOpenChange={changePreview}
        onGoToSettings={() => setPreviewOpen(false)}
      />
    </PageContainer>
  );
}
