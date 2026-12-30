"use client";

import type { ReactElement } from "react";
import { useI18n } from "@/components/i18n-provider";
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
  assistantHref = "/assistant",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
  assistantHref?: string;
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
        <PreviewTab
          embedded
          hideSubtitle
          variant="acme"
          assistantHref={assistantHref}
        />
      </SheetContent>
    </Sheet>
  );
}
