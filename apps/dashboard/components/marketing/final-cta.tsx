import { buttonVariants } from "@/components/ui/button";
import type { IndustryPageContent } from "./content-types";

export function FinalCTA({
  finalCta,
  inquiryHref,
}: {
  finalCta: IndustryPageContent["finalCta"];
  inquiryHref: string;
}) {
  return (
    <section
      id="contacto"
      data-slot="industry-final-cta"
      className="scroll-mt-24 bg-foreground py-20 text-background sm:py-28"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 text-center sm:px-8">
        <h2 className="text-3xl font-bold leading-tight tracking-tight text-background sm:text-4xl lg:text-5xl">
          {finalCta.title}
        </h2>
        <p className="max-w-2xl text-lg leading-relaxed text-background/90">
          {finalCta.body}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <a
            href={inquiryHref}
            className={buttonVariants({
              size: "lg",
              className: "h-auto px-7 py-3.5 text-base",
            })}
          >
            {finalCta.primaryLabel}
          </a>
          <a
            href="#demo"
            className="inline-flex items-center justify-center rounded-lg border border-background/40 bg-foreground/45 px-7 py-3.5 text-base font-semibold text-background transition-colors hover:bg-foreground/65"
          >
            {finalCta.secondaryLabel}
          </a>
        </div>
      </div>
    </section>
  );
}
