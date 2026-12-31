"use client";

import { LOCKED_SAFETY_RULES } from "@ab/config";
import { GuardedLink as Link } from "@/components/guarded-link";
import { useI18n } from "@/components/i18n-provider";
import { Badge } from "@/components/ui/badge";

/**
 * Read-only display of server-enforced locked safety rules. There is no toggle:
 * tenant users cannot disable these rules in V1.
 */
export function LockedSafetyRules() {
  const { locale, t } = useI18n();

  return (
    <section
      data-slot="locked-safety-rules"
      className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4"
      aria-label={t("assistant.safety.title")}
    >
      <div className="grid gap-1">
        <p className="text-sm font-medium text-foreground">
          {t("assistant.safety.title")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("assistant.safety.description")}
        </p>
        <Link
          href="/help#assistant-safety"
          className="w-fit text-xs font-medium text-primary underline underline-offset-2"
        >
          {t("help.more")}
        </Link>
      </div>
      <ul className="grid gap-2 text-xs text-muted-foreground">
        {LOCKED_SAFETY_RULES.map((rule) => (
          <li key={rule.id} className="grid gap-0.5">
            <span className="flex flex-wrap items-center gap-2 font-medium text-foreground">
              {rule.name[locale]}
              <Badge variant="outline">{t("assistant.safety.lockedBadge")}</Badge>
            </span>
            <span>{rule.description[locale]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
