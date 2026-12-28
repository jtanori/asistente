"use client";

import type { ReactElement } from "react";
import { useI18n } from "@/components/i18n-provider";
import { UnsupportedBlock } from "@/components/onboarding/onboarding-ui";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PreviewTab } from "./preview-tab";

export function PreviewSheet({
  open,
  onOpenChange,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
}) {
  const { t } = useI18n();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side="right"
        className="min-w-0 sm:max-w-[480px]"
        messages={{ close: t("common.close") }}
      >
        <SheetHeader className="pr-8">
          <SheetTitle>{t("preview.title")}</SheetTitle>
          <SheetDescription>{t("preview.subtitle")}</SheetDescription>
        </SheetHeader>
        <PreviewTab embedded hideSubtitle variant="acme" />
        <UnsupportedBlock
          title={t("preview.upcoming.title")}
          description={t("preview.upcoming.description")}
          badgeLabel={t("onboarding.status.unavailable")}
        />
      </SheetContent>
    </Sheet>
  );
}
