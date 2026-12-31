import {
  BookOpen,
  Briefcase,
  Clock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { MarketingIconName, MarketingBenefitItem } from "./content-types";

const ICONS: Record<MarketingIconName, LucideIcon> = {
  clock: Clock,
  book: BookOpen,
  users: Users,
  briefcase: Briefcase,
  shield: ShieldCheck,
  message: MessageCircle,
  sparkles: Sparkles,
};

export function IndustryBenefits({
  title,
  intro,
  items,
}: {
  title: string;
  intro: string;
  items: MarketingBenefitItem[];
}) {
  return (
    <section
      id="beneficios"
      data-slot="industry-benefits"
      className="scroll-mt-24 py-20 sm:py-24"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
        <div className="mb-12 grid items-end gap-8 lg:grid-cols-12">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:col-span-7 lg:text-5xl">
            {title}
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground lg:col-span-5">
            {intro}
          </p>
        </div>

        <div className="grid gap-8 border-t border-border pt-10 md:grid-cols-3">
          {items.map((item, index) => {
            const Icon = ICONS[item.icon];
            return (
              <div
                key={item.title}
                className={
                  index === 1
                    ? "flex flex-col gap-3 md:border-x md:border-border md:px-6"
                    : index === 2
                      ? "flex flex-col gap-3 md:pl-6"
                      : "flex flex-col gap-3"
                }
              >
                <Icon className="size-8 text-primary" aria-hidden="true" />
                <h3 className="text-xl font-bold leading-snug text-foreground">
                  {item.title}
                </h3>
                <p className="text-base leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
