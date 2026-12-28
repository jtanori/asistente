"use client";

import { useI18n } from "@/components/i18n-provider";
import { UnsupportedBlock } from "@/components/onboarding/onboarding-ui";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PreviewTab } from "./preview-tab";

export function PreviewSheet({
  open,
  onOpenChange,
  onGoToSettings,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGoToSettings?: () => void;
}) {
  const { t } = useI18n();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="sm:max-w-[480px]"
        messages={{ close: t("common.close") }}
      >
        <SheetHeader className="pr-8">
          <SheetTitle>{t("preview.title")}</SheetTitle>
          <SheetDescription>{t("preview.subtitle")}</SheetDescription>
        </SheetHeader>
        <PreviewTab
          embedded
          hideSubtitle
          variant="acme"
          onGoToSettings={onGoToSettings ?? (() => onOpenChange(false))}
        />
        <UnsupportedBlock
          title={t("preview.upcoming.title")}
          description={t("preview.upcoming.description")}
          badgeLabel={t("onboarding.status.unavailable")}
        />
      </SheetContent>
    </Sheet>
  );
}
